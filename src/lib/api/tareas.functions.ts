import { createServerFn, type ServerFnContext } from "@/lib/server-fn";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Tables } from "@/integrations/supabase/types";
import {
  prioridadesTarea,
  archivoTareaPermitido,
  bucketAdjuntosTarea,
  maxAdjuntoTarea,
  frecuenciasTarea,
  idsTiposEvidenciaTarea,
  type FrecuenciaTarea,
  type TipoEvidenciaTarea,
} from "@/lib/tareas";
import { coloresPerfil } from "@/lib/roles/colores-perfil.server";

const estados = [
  "pendiente",
  "en_progreso",
  "en_validacion",
  "completada",
  "cerrada",
  "cancelada",
] as const;
export type TareaEstatus = (typeof estados)[number];
export type AdjuntoTarea = Tables<"obra_tarea_adjuntos">;
export type ComentarioTarea = Pick<
  Tables<"obra_tarea_comentarios">,
  "id" | "autor_id" | "autor_nombre" | "comentario" | "created_at"
>;
export type Tarea = Omit<Tables<"obra_tareas">, "estatus"> & {
  estatus: TareaEstatus;
  asignado_nombre: string | null;
  creado_por_nombre: string | null;
  /** Ruta de la foto de perfil en el bucket de avatares. */
  asignado_avatar: string | null;
  creado_por_avatar: string | null;
  /** Color del rol de cada persona (hex), para el avatar sin foto. */
  asignado_color: string | null;
  creado_por_color: string | null;
  obra_nombre: string | null;
  /** Número de archivos adjuntos a la tarea. */
  adjuntos: number;
  /** Recurrentes abiertas: próxima vez que toca ejecutarla. */
  proxima_ejecucion?: string | null;
  requiere_evidencia?: boolean;
  evidencia_tipos?: TipoEvidenciaTarea[] | null;
  es_recurrente?: boolean;
  recurrencia_frecuencia?: FrecuenciaTarea | null;
  recurrencia_dia?: number | null;
  recurrencia_hora?: string | null;
};
const obra = z.object({ obraId: z.string().uuid() });
const registro = z.object({ id: z.string().uuid() });
const version = registro.extend({ version: z.string().datetime({ offset: true }) });
const campos = obra.extend({
  titulo: z.string().trim().min(1).max(255),
  descripcion: z.string().trim().max(2000).nullish(),
  asignado_a: z.string().uuid(),
  fecha_limite: z.string().datetime({ offset: true }),
  prioridad: z.enum(prioridadesTarea),
  padre_id: z.string().uuid().nullish(),
  requiere_evidencia: z.boolean().default(false),
  // Vacío: cualquier archivo sirve como evidencia.
  evidencia_tipos: z.array(z.enum(idsTiposEvidenciaTarea)).max(6).default([]),
  es_recurrente: z.boolean().default(false),
  recurrencia_frecuencia: z.enum(frecuenciasTarea).nullish(),
  // Semanal: día de la semana (0 = domingo). Mensual: día del mes (1-31).
  recurrencia_dia: z.number().int().min(0).max(31).nullish(),
  recurrencia_hora: z
    .string()
    .regex(/^\d{2}:\d{2}(:\d{2})?$/)
    .nullish(),
});
const adjunto = z.object({
  tareaId: z.string().uuid(),
  nombre: z.string().trim().min(1).max(255),
  path: z.string().trim().min(1).max(500),
  tamano: z.number().int().positive().max(maxAdjuntoTarea),
});
const comentario = registro.extend({
  comentario: z.string().trim().min(1).max(2000),
});

async function listar(
  { supabase }: ServerFnContext,
  filtros: {
    obraId?: string;
    asignadoA?: string;
    soloEstatus?: TareaEstatus[];
    empresaId?: string;
  },
) {
  const { obraId, asignadoA, soloEstatus, empresaId } = filtros;
  const tareas: Tarea[] = [];
  // Páginas pequeñas también limitan el tamaño de los filtros de nombres de PostgREST.
  const tamano = 80;
  for (let inicio = 0; ; inicio += tamano) {
    // proxima_ejecucion es un campo calculado en la base (migración 20261214140000);
    // los tipos generados no lo conocen, por eso se declara aparte en Tarea.
    let query = supabase.from("obra_tareas").select("*, proxima_ejecucion" as "*");
    if (obraId) query = query.eq("obra_id", obraId);
    if (empresaId) query = query.eq("company_id", empresaId);
    if (asignadoA) query = query.eq("asignado_a", asignadoA);
    if (soloEstatus) query = query.in("estatus", soloEstatus);
    const { data, error } = await query
      .order("fecha_limite", { nullsFirst: false })
      .order("created_at")
      .order("id")
      .range(inicio, inicio + tamano - 1);
    if (error) throw new Error(error.message);
    if (!data.length) break;
    const ids = [...new Set(data.flatMap((t) => [t.asignado_a, t.creado_por]))];
    const [personas, obras, colores, adjuntos] = await Promise.all([
      supabase.from("profiles").select("id,nombre_completo,avatar_url").in("id", ids),
      obraId
        ? Promise.resolve({ data: [], error: null })
        : supabase
            .from("obras")
            .select("id,nombre")
            .in("id", [...new Set(data.map((t) => t.obra_id))]),
      coloresPerfil(
        supabase,
        ids,
        data.map((t) => t.obra_id),
      ),
      supabase
        .from("obra_tarea_adjuntos")
        .select("tarea_id")
        .in(
          "tarea_id",
          data.map((t) => t.id),
        ),
    ]);
    const fallo = personas.error ?? obras.error ?? adjuntos.error;
    if (fallo) throw new Error(fallo.message);
    const adjuntosPorTarea = new Map<string, number>();
    for (const a of adjuntos.data ?? [])
      adjuntosPorTarea.set(a.tarea_id, (adjuntosPorTarea.get(a.tarea_id) ?? 0) + 1);
    const nombres = new Map(personas.data?.map((p) => [p.id, p.nombre_completo]));
    const avatares = new Map(personas.data?.map((p) => [p.id, p.avatar_url]));
    const obrasPorId = new Map(obras.data?.map((o) => [o.id, o.nombre]));
    tareas.push(
      ...data.map((t) => ({
        ...t,
        proxima_ejecucion:
          (t as typeof t & { proxima_ejecucion?: string | null }).proxima_ejecucion ?? null,
        estatus: t.estatus as TareaEstatus,
        asignado_nombre: nombres.get(t.asignado_a) ?? null,
        creado_por_nombre: nombres.get(t.creado_por) ?? null,
        asignado_avatar: avatares.get(t.asignado_a) ?? null,
        creado_por_avatar: avatares.get(t.creado_por) ?? null,
        asignado_color: colores.enObra(t.asignado_a, t.obra_id),
        creado_por_color: colores.enObra(t.creado_por, t.obra_id),
        obra_nombre: obrasPorId.get(t.obra_id) ?? null,
        adjuntos: adjuntosPorTarea.get(t.id) ?? 0,
      })),
    );
    if (data.length < tamano) break;
  }
  return tareas;
}

export const listMisTareasObra = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(obra)
  .handler(({ context, data }) =>
    // Lo que el responsable aún puede trabajar; lo enviado a validación espera a otra persona.
    listar(context, {
      obraId: data.obraId,
      asignadoA: context.userId,
      soloEstatus: ["pendiente", "en_progreso"],
    }),
  );

export const listTareasObra = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(obra)
  .handler(({ context, data }) => listar(context, { obraId: data.obraId }));

export const listTareasAdministracion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const empresa = await context.supabase.rpc("current_company_id");
    if (empresa.error || !empresa.data) throw new Error("Sin empresa asociada");
    const { data, error } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("company_id", empresa.data)
      .eq("user_id", context.userId)
      .in("role", ["director", "administrativo", "supervisor"]);
    if (error) throw new Error(error.message);
    if (!data?.length) throw new Error("Sin acceso a la vista de Administración");
    return listar(context, {
      empresaId: empresa.data,
      soloEstatus: data.some(({ role }) => role === "director")
        ? undefined
        : ["pendiente", "en_progreso", "en_validacion"],
    });
  });

export const listResponsablesTarea = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(obra)
  .handler(async ({ context, data }) => {
    const respuesta = await context.supabase.rpc("tarea_responsables", { _obra: data.obraId });
    if (respuesta.error) throw new Error(respuesta.error.message);
    return respuesta.data;
  });

export const getFechaFinObra = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(obra)
  .handler(async ({ context, data }) => {
    const { data: row, error } = await context.supabase
      .from("obras")
      .select("fecha_terminacion")
      .eq("id", data.obraId)
      .single();
    if (error) throw new Error(error.message);
    return row?.fecha_terminacion ?? null;
  });

async function guardarTarea(
  { supabase }: ServerFnContext,
  data: z.infer<typeof campos> & Partial<z.infer<typeof version>>,
) {
  const { data: id, error } = await supabase.rpc("tarea_guardar", {
    _obra: data.obraId,
    _titulo: data.titulo,
    _asignado: data.asignado_a,
    _descripcion: data.descripcion ?? undefined,
    _fecha: data.fecha_limite ?? undefined,
    _prioridad: data.prioridad,
    _requiere_evidencia: data.requiere_evidencia,
    _evidencia_tipos: data.requiere_evidencia ? data.evidencia_tipos : [],
    _es_recurrente: data.es_recurrente,
    _recurrencia_frecuencia: data.es_recurrente
      ? (data.recurrencia_frecuencia ?? "semanal")
      : undefined,
    _recurrencia_dia: data.es_recurrente ? (data.recurrencia_dia ?? undefined) : undefined,
    _recurrencia_hora: data.es_recurrente ? (data.recurrencia_hora ?? undefined) : undefined,
    _padre: data.padre_id ?? undefined,
    _id: data.id,
    _version: data.version,
  } as never);
  if (error) throw new Error(error.message);
  return { id };
}

export const crearTarea = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(campos)
  .handler(({ context, data }) => guardarTarea(context, data));

export const editarTarea = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(campos.merge(version))
  .handler(({ context, data }) => guardarTarea(context, data));

export const actualizarTareaEstatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    version.extend({
      estatus: z.enum(estados),
      nota: z.string().trim().max(2000).optional(),
      foto: z
        .string()
        .max(700000)
        .regex(/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/)
        .optional(),
    }),
  )
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase.rpc("tarea_cambiar_estatus", {
      _id: data.id,
      _estatus: data.estatus,
      _version: data.version,
      _nota: data.nota,
      _foto: data.foto,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const historialTarea = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(registro)
  .handler(async ({ context, data }) => {
    const respuesta = await context.supabase
      .from("tarea_historial")
      .select("id,accion,actor_nombre,fecha,nota,tiene_foto")
      .eq("tarea_id", data.id)
      .order("fecha", { ascending: false })
      .order("id");
    if (respuesta.error) throw new Error(respuesta.error.message);
    return respuesta.data;
  });

export const fotoHistorialTarea = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(registro)
  .handler(async ({ context, data }) => {
    const respuesta = await context.supabase
      .from("tarea_historial")
      .select("foto")
      .eq("id", data.id)
      .single();
    if (respuesta.error) throw new Error(respuesta.error.message);
    return respuesta.data.foto;
  });

export const listComentariosTarea = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(registro)
  .handler(async ({ context, data }) => {
    const respuesta = await context.supabase
      .from("obra_tarea_comentarios")
      .select("id,autor_id,autor_nombre,comentario,created_at")
      .eq("tarea_id", data.id)
      .order("created_at")
      .order("id");
    if (respuesta.error) throw new Error(respuesta.error.message);
    return respuesta.data;
  });

export const comentarTarea = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(comentario)
  .handler(async ({ context, data }) => {
    const { data: id, error } = await context.supabase.rpc("tarea_comentar", {
      _tarea: data.id,
      _comentario: data.comentario,
    });
    if (error) throw new Error(error.message);
    return { id };
  });

export const listAdjuntosTarea = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(registro)
  .handler(async ({ context, data }) => {
    const respuesta = await context.supabase
      .from("obra_tarea_adjuntos")
      .select("id,nombre,path,tamano,creado_por,created_at")
      .eq("tarea_id", data.id)
      .order("created_at")
      .order("id");
    if (respuesta.error) throw new Error(respuesta.error.message);
    return respuesta.data;
  });

export const registrarAdjuntoTarea = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(adjunto)
  .handler(async ({ context, data }) => {
    const destino = await context.supabase.rpc("tarea_adjunto_empresa", {
      _tarea: data.tareaId,
    });
    if (destino.error) throw new Error(destino.error.message);
    if (!destino.data) throw new Error("La tarea ya no está disponible");
    if (!data.path.startsWith(`${destino.data}/${data.tareaId}/`)) {
      throw new Error("La ruta del archivo no corresponde a la tarea");
    }
    if (!archivoTareaPermitido({ name: data.path, type: "" })) {
      throw new Error("Solo se permiten archivos Excel, Word, PowerPoint, PDF, XML e imágenes");
    }
    const { data: fila, error } = await context.supabase
      .from("obra_tarea_adjuntos")
      .insert({
        company_id: destino.data,
        tarea_id: data.tareaId,
        nombre: data.nombre,
        path: data.path,
        tamano: data.tamano,
        creado_por: context.userId,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return fila;
  });

export const eliminarAdjuntoTarea = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(registro)
  .handler(async ({ context, data }) => {
    const adjuntoActual = await context.supabase
      .from("obra_tarea_adjuntos")
      .select("id,path")
      .eq("id", data.id)
      .maybeSingle();
    if (adjuntoActual.error) throw new Error(adjuntoActual.error.message);
    if (!adjuntoActual.data) throw new Error("El adjunto ya no está disponible");
    const borrado = await context.supabase.storage
      .from(bucketAdjuntosTarea)
      .remove([adjuntoActual.data.path]);
    if (borrado.error) throw new Error(borrado.error.message);
    const { error } = await context.supabase.from("obra_tarea_adjuntos").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const eliminarTarea = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(version)
  .handler(async ({ context, data }) => {
    const hijas = await context.supabase.from("obra_tareas").select("id").eq("padre_id", data.id);
    if (hijas.error) throw new Error(hijas.error.message);
    const adjuntos = await context.supabase
      .from("obra_tarea_adjuntos")
      .select("path")
      .in("tarea_id", [data.id, ...hijas.data.map(({ id }) => id)]);
    if (adjuntos.error) throw new Error(adjuntos.error.message);
    const actual = await context.supabase
      .from("obra_tareas")
      .select("id")
      .eq("id", data.id)
      .eq("updated_at", data.version)
      .maybeSingle();
    if (actual.error) throw new Error(actual.error.message);
    if (!actual.data) throw new Error("La tarea cambió o no tienes permiso para eliminarla.");
    // Se borran antes que la tarea: la política de Storage exige que siga existiendo.
    if (adjuntos.data.length) {
      const borrado = await context.supabase.storage
        .from(bucketAdjuntosTarea)
        .remove(adjuntos.data.map(({ path }) => path));
      if (borrado.error) throw new Error(borrado.error.message);
    }
    const respuesta = await context.supabase
      .from("obra_tareas")
      .delete()
      .eq("id", data.id)
      .eq("updated_at", data.version)
      .select("id")
      .maybeSingle();
    if (respuesta.error) throw new Error(respuesta.error.message);
    if (!respuesta.data) throw new Error("La tarea cambió o no tienes permiso para eliminarla.");
    return { ok: true };
  });
