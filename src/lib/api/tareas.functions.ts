import { createServerFn, type ServerFnContext } from "@/lib/server-fn";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Tables } from "@/integrations/supabase/types";

const estados = ["pendiente", "en_progreso", "completada", "cancelada"] as const;
export type TareaEstatus = (typeof estados)[number];
export type Tarea = Omit<Tables<"obra_tareas">, "estatus"> & {
  estatus: TareaEstatus;
  asignado_nombre: string | null;
  creado_por_nombre: string | null;
  obra_nombre: string | null;
};
const obra = z.object({ obraId: z.string().uuid() });
const registro = z.object({ id: z.string().uuid() });
const version = registro.extend({ version: z.string().datetime({ offset: true }) });
const campos = obra.extend({
  titulo: z.string().trim().min(1).max(255),
  descripcion: z.string().trim().max(2000).nullish(),
  asignado_a: z.string().uuid(),
  fecha_limite: z.string().date().nullish(),
});

async function listar(
  { supabase }: ServerFnContext,
  filtros: { obraId?: string; asignadoA?: string; soloAbiertas?: boolean; empresaId?: string },
) {
  const { obraId, asignadoA, soloAbiertas, empresaId } = filtros;
  const tareas: Tarea[] = [];
  // Páginas pequeñas también limitan el tamaño de los filtros de nombres de PostgREST.
  const tamano = 80;
  for (let inicio = 0; ; inicio += tamano) {
    let query = supabase.from("obra_tareas").select("*");
    if (obraId) query = query.eq("obra_id", obraId);
    if (empresaId) query = query.eq("company_id", empresaId);
    if (asignadoA) query = query.eq("asignado_a", asignadoA);
    if (soloAbiertas) query = query.in("estatus", ["pendiente", "en_progreso"]);
    const { data, error } = await query
      .order("fecha_limite", { nullsFirst: false })
      .order("created_at")
      .order("id")
      .range(inicio, inicio + tamano - 1);
    if (error) throw new Error(error.message);
    if (!data.length) break;
    const ids = [...new Set(data.flatMap((t) => [t.asignado_a, t.creado_por]))];
    const [personas, obras] = await Promise.all([
      supabase.from("profiles").select("id,nombre_completo").in("id", ids),
      obraId
        ? Promise.resolve({ data: [], error: null })
        : supabase
            .from("obras")
            .select("id,nombre")
            .in("id", [...new Set(data.map((t) => t.obra_id))]),
    ]);
    if (personas.error || obras.error) throw new Error((personas.error ?? obras.error)?.message);
    const nombres = new Map(personas.data?.map((p) => [p.id, p.nombre_completo]));
    const obrasPorId = new Map(obras.data?.map((o) => [o.id, o.nombre]));
    tareas.push(
      ...data.map((t) => ({
        ...t,
        estatus: t.estatus as TareaEstatus,
        asignado_nombre: nombres.get(t.asignado_a) ?? null,
        creado_por_nombre: nombres.get(t.creado_por) ?? null,
        obra_nombre: obrasPorId.get(t.obra_id) ?? null,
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
    listar(context, { obraId: data.obraId, asignadoA: context.userId, soloAbiertas: true }),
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
      soloAbiertas: !data.some(({ role }) => role === "director"),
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

export const crearTarea = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(campos)
  .handler(async ({ context, data }) => {
    const { data: perfil, error } = await context.supabase
      .from("profiles")
      .select("company_id")
      .eq("id", context.userId)
      .single();
    if (error || !perfil.company_id) throw new Error("Sin empresa asociada");
    const { obraId, ...detalle } = data;
    const respuesta = await context.supabase
      .from("obra_tareas")
      .insert({
        ...detalle,
        obra_id: obraId,
        company_id: perfil.company_id,
        creado_por: context.userId,
      })
      .select("id")
      .single();
    if (respuesta.error) throw new Error(respuesta.error.message);
    return respuesta.data;
  });

export const editarTarea = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(campos.merge(version))
  .handler(async ({ context, data }) => {
    const { id, version, obraId, ...detalle } = data;
    const respuesta = await context.supabase
      .from("obra_tareas")
      .update(detalle)
      .eq("id", id)
      .eq("obra_id", obraId)
      .eq("updated_at", version)
      .select("id")
      .maybeSingle();
    if (respuesta.error) throw new Error(respuesta.error.message);
    if (!respuesta.data)
      throw new Error("La tarea cambió o ya no está disponible. Vuelve a abrirla.");
    return respuesta.data;
  });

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

export const eliminarTarea = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(version)
  .handler(async ({ context, data }) => {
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
