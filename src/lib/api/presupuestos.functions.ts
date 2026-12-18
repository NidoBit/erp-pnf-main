import { createServerFn } from "@/lib/server-fn";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requirePermission } from "@/lib/permisos/require";
import { notifySupervisoresOC, notifyResidenteOC } from "./_oc-notify.server";
import { calcularSemana } from "@/lib/estimacion-utils";

import {
  completarJerarquiaPresupuesto,
  esClavePresupuesto,
  nivelDeClave,
  procesarRenglones,
  procesarOrdenCambio,
  reconstruirVigente,
  montosVersionesBase,
  type RenglonInput,
  type RenglonBase,
  type RenglonOC,
  type OCInput,
} from "@/lib/presupuesto-utils";

async function getCompanyAndIsDirector(supabase: any, userId: string) {
  const { data: profile } = await supabase
    .from("profiles")
    .select("company_id")
    .eq("id", userId)
    .maybeSingle();
  if (!profile?.company_id) throw new Error("Sin empresa asociada");
  const { data: dir } = await supabase
    .from("user_roles")
    .select("id")
    .eq("user_id", userId)
    .eq("company_id", profile.company_id)
    .eq("role", "director")
    .maybeSingle();
  return { companyId: profile.company_id as string, isDirector: !!dir };
}

async function validarEliminacionesEstimadas(supabase: any, obraId: string, claves: string[]) {
  if (claves.length === 0) return;
  const { data: estimados, error: renglonesError } = await supabase
    .from("obra_estimacion_renglones")
    .select("renglon_clave, obra_estimaciones!inner(obra_id)")
    .eq("obra_estimaciones.obra_id", obraId)
    .in("renglon_clave", claves)
    .gt("cantidad_ejecutada", 0)
    .limit(1);
  if (renglonesError) throw new Error(renglonesError.message);
  if (estimados?.length) {
    throw new Error(
      `No se puede eliminar ${estimados[0].renglon_clave}: ya fue utilizado en una estimación`,
    );
  }
}

/**
 * Recalcula obras.monto_contratado como la suma del monto_total de todos los
 * presupuestos autorizados de la obra (base + órdenes de cambio).
 */
async function recalcularMontoContratado(supabase: any, obraId: string) {
  const { data: rows, error } = await supabase
    .from("obra_presupuestos")
    .select("monto_total")
    .eq("obra_id", obraId)
    .eq("estatus", "autorizado");
  if (error) throw new Error(error.message);
  const total = (rows ?? []).reduce(
    (acc: number, r: { monto_total: number | null }) => acc + (Number(r.monto_total) || 0),
    0,
  );
  const { error: updErr } = await supabase
    .from("obras")
    .update({ monto_contratado: total })
    .eq("id", obraId);
  if (updErr) throw new Error(updErr.message);
}

export const listPresupuestos = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ obraId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: rows, error } = await supabase
      .from("obra_presupuestos")
      .select(
        "id, tipo, numero, nombre, descripcion, estatus, monto_total, enviado_at, enviado_por, autorizado_at, autorizado_por, rechazado_at, rechazado_por, rechazo_motivo, created_at",
      )
      .eq("obra_id", data.obraId)
      .order("tipo", { ascending: true })
      .order("numero", { ascending: true });
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const getPresupuesto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: presupuesto, error } = await supabase
      .from("obra_presupuestos")
      .select("*")
      .eq("id", data.id)
      .single();
    if (error) throw new Error(error.message);
    const { data: renglones, error: e2 } = await supabase
      .from("obra_presupuesto_renglones")
      .select("*")
      .eq("presupuesto_id", data.id)
      .order("orden", { ascending: true });
    if (e2) throw new Error(e2.message);
    return { presupuesto, renglones: renglones ?? [] };
  });

// Solo puede haber una orden de cambio abierta (borrador o solicitada) por obra.
// Se cierra cuando el director la autoriza o la rechaza.
async function validarSinOrdenCambioAbierta(supabase: any, obraId: string, excluirId?: string) {
  let query = supabase
    .from("obra_presupuestos")
    .select("id, numero, estatus")
    .eq("obra_id", obraId)
    .eq("tipo", "adenda")
    .in("estatus", ["borrador", "solicitada"])
    .limit(1);
  if (excluirId) query = query.neq("id", excluirId);
  const { data: abierta, error } = await query.maybeSingle();
  if (error) throw new Error(error.message);
  if (abierta) {
    throw new Error(
      `Ya existe la orden de cambio ${abierta.numero} ${abierta.estatus === "solicitada" ? "en autorización" : "en borrador"}. Termínala antes de crear otra.`,
    );
  }
}

export const crearPresupuesto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        obraId: z.string().uuid(),
        tipo: z.enum(["base", "adenda"]),
        nombre: z.string().trim().min(1).max(255),
        descripcion: z.string().trim().max(1000).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { companyId } = await getCompanyAndIsDirector(supabase, userId);

    if (data.tipo === "base") {
      await requirePermission(supabase, userId, "presupuestos.crear_base", data.obraId);
    } else {
      await requirePermission(supabase, userId, "presupuestos.crear_oc", data.obraId);
    }

    let numero = 0;
    if (data.tipo === "adenda") {
      // Requiere base autorizado
      const { data: base } = await supabase
        .from("obra_presupuestos")
        .select("id, estatus")
        .eq("obra_id", data.obraId)
        .eq("tipo", "base")
        .maybeSingle();
      if (!base || base.estatus !== "autorizado")
        throw new Error("Primero autoriza el presupuesto base de la obra");
      await validarSinOrdenCambioAbierta(supabase, data.obraId);
      const { data: maxRow } = await supabase
        .from("obra_presupuestos")
        .select("numero")
        .eq("obra_id", data.obraId)
        .eq("tipo", "adenda")
        .order("numero", { ascending: false })
        .limit(1)
        .maybeSingle();
      numero = (maxRow?.numero ?? 0) + 1;
    } else {
      // Solo permitir un base (en borrador o autorizado)
      const { data: existing } = await supabase
        .from("obra_presupuestos")
        .select("id")
        .eq("obra_id", data.obraId)
        .eq("tipo", "base")
        .limit(1)
        .maybeSingle();
      if (existing) throw new Error("Ya existe un presupuesto base para esta obra");
    }

    const { data: created, error } = await supabase
      .from("obra_presupuestos")
      .insert({
        obra_id: data.obraId,
        company_id: companyId,
        tipo: data.tipo,
        numero,
        nombre: data.tipo === "base" ? "Presupuesto base" : data.nombre,
        descripcion: data.descripcion ?? null,
        created_by: userId,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: created.id as string };
  });

const renglonSchema = z.object({
  clave: z.string().trim().min(1).max(50),
  concepto: z.string().trim().min(1),
  unidad: z.string().trim().max(20).nullable().optional(),
  cantidad: z.number().finite().nullable().optional(),
  precio_unitario: z.number().finite().nullable().optional(),
});

export const guardarRenglones = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        presupuestoId: z.string().uuid(),
        renglones: z.array(renglonSchema).max(5000),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const { data: presupuesto } = await supabase
      .from("obra_presupuestos")
      .select("id, estatus, tipo")
      .eq("id", data.presupuestoId)
      .single();
    if (!presupuesto) throw new Error("Presupuesto no encontrado");
    await requirePermission(
      supabase,
      userId,
      presupuesto.tipo === "adenda" ? "presupuestos.crear_oc" : "presupuestos.crear_base",
      { table: "obra_presupuestos", id: data.presupuestoId },
    );
    if (presupuesto.estatus === "autorizado")
      throw new Error("El presupuesto está autorizado y no se puede editar. Crea una adenda.");

    const { renglones, errores, montoTotal } = procesarRenglones(data.renglones as RenglonInput[]);
    if (errores.length > 0) {
      throw new Error(
        `Errores en ${errores.length} renglón(es): ${errores
          .slice(0, 3)
          .map((e) => `${e.clave || "(s/c)"}: ${e.errores.join(", ")}`)
          .join(" | ")}`,
      );
    }

    // Reemplazar todos los renglones
    const { error: delErr } = await supabase
      .from("obra_presupuesto_renglones")
      .delete()
      .eq("presupuesto_id", data.presupuestoId);
    if (delErr) throw new Error(delErr.message);

    if (renglones.length > 0) {
      const rows = renglones.map((r) => ({
        presupuesto_id: data.presupuestoId,
        clave: r.clave,
        nivel: r.nivel,
        parent_clave: r.parent_clave,
        concepto: r.concepto,
        unidad: r.unidad,
        cantidad: r.cantidad,
        precio_unitario: r.precio_unitario,
        importe: r.importe,
        es_grupo: r.es_grupo,
        orden: r.orden,
      }));
      const { error: insErr } = await supabase.from("obra_presupuesto_renglones").insert(rows);
      if (insErr) throw new Error(insErr.message);
    }

    const { error: updErr } = await supabase
      .from("obra_presupuestos")
      .update({ monto_total: montoTotal })
      .eq("id", data.presupuestoId);
    if (updErr) throw new Error(updErr.message);

    return { ok: true, montoTotal, renglonesCount: renglones.length };
  });

export const autorizarPresupuesto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { isDirector } = await getCompanyAndIsDirector(supabase, userId);

    const { data: pres, error: pErr } = await supabase
      .from("obra_presupuestos")
      .select("obra_id, tipo, estatus, enviado_por")
      .eq("id", data.id)
      .single();
    if (pErr) throw new Error(pErr.message);

    if (pres.tipo === "adenda") {
      await requirePermission(supabase, userId, "presupuestos.autorizar_oc", {
        table: "obra_presupuestos",
        id: data.id,
      });
      if (pres.estatus !== "solicitada")
        throw new Error("La orden de cambio debe haber sido solicitada por el residente");
      if (pres.enviado_por && pres.enviado_por === userId && !isDirector)
        throw new Error("No puedes autorizar una OC que tú mismo solicitaste");
    } else {
      await requirePermission(supabase, userId, "presupuestos.autorizar_base", {
        table: "obra_presupuestos",
        id: data.id,
      });
      if (pres.estatus !== "solicitada")
        throw new Error("El presupuesto base debe haber sido enviado a autorización");
      if (pres.enviado_por && pres.enviado_por === userId && !isDirector)
        throw new Error("No puedes autorizar un presupuesto que tú mismo enviaste");
    }

    const { count } = await supabase
      .from("obra_presupuesto_renglones")
      .select("id", { count: "exact", head: true })
      .eq("presupuesto_id", data.id);
    if (!count || count === 0) throw new Error("El presupuesto no tiene renglones cargados");

    if (pres.tipo === "adenda") {
      const { data: eliminaciones, error: eliminacionesError } = await supabase
        .from("obra_presupuesto_renglones")
        .select("clave")
        .eq("presupuesto_id", data.id)
        .eq("tipo_movimiento", "eliminacion");
      if (eliminacionesError) throw new Error(eliminacionesError.message);
      await validarEliminacionesEstimadas(
        supabase,
        pres.obra_id,
        (eliminaciones ?? []).map((r) => r.clave),
      );
    }

    const { error } = await supabase
      .from("obra_presupuestos")
      .update({
        estatus: "autorizado",
        autorizado_por: userId,
        autorizado_at: new Date().toISOString(),
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);

    await recalcularMontoContratado(supabase, pres.obra_id);

    if (pres.tipo === "adenda") {
      try {
        await notifyResidenteOC(supabase, {
          residenteId: pres.enviado_por,
          actorUserId: userId,
          obraId: pres.obra_id,
          tipo: "oc_presupuesto_autorizada",
          link: `/app/obras/${pres.obra_id}/presupuesto?tab=adendas&ver=${data.id}`,
        });
      } catch (e: any) {
        console.error("[notificaciones] oc_presupuesto_autorizada error", e?.message);
      }
    }

    return { ok: true };
  });

// Solicitar autorización de una OC (residente -> supervisor)
export const solicitarAutorizacionPresupuesto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: pres } = await supabase
      .from("obra_presupuestos")
      .select("obra_id, tipo, estatus")
      .eq("id", data.id)
      .single();
    if (!pres) throw new Error("Presupuesto no encontrado");
    if (pres.estatus !== "borrador") throw new Error("Solo se puede solicitar desde borrador");

    await requirePermission(
      supabase,
      userId,
      pres.tipo === "adenda" ? "presupuestos.crear_oc" : "presupuestos.crear_base",
      { table: "obra_presupuestos", id: data.id },
    );

    const { count } = await supabase
      .from("obra_presupuesto_renglones")
      .select("id", { count: "exact", head: true })
      .eq("presupuesto_id", data.id);
    if (!count) throw new Error("El presupuesto no tiene renglones capturados");
    const { error } = await supabase
      .from("obra_presupuestos")
      .update({
        estatus: "solicitada",
        enviado_at: new Date().toISOString(),
        enviado_por: userId,
        rechazado_at: null,
        rechazado_por: null,
        rechazo_motivo: null,
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);

    try {
      await notifySupervisoresOC(supabase, {
        userId,
        obraId: pres.obra_id,
        tipo: "oc_presupuesto_solicitada",
        link: `/app/obras/${pres.obra_id}`,
      });
    } catch (e: any) {
      console.error("[notificaciones] oc_presupuesto_solicitada error", e?.message);
    }

    return { ok: true };
  });

// Rechazar OC solicitada (supervisor)
export const rechazarPresupuesto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        motivo: z.string().trim().min(3).max(500),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: pres } = await supabase
      .from("obra_presupuestos")
      .select("obra_id, tipo, estatus, enviado_por")
      .eq("id", data.id)
      .single();
    if (!pres) throw new Error("Presupuesto no encontrado");
    if (pres.estatus !== "solicitada")
      throw new Error("Solo se puede rechazar una solicitud pendiente");

    await requirePermission(
      supabase,
      userId,
      pres.tipo === "adenda" ? "presupuestos.autorizar_oc" : "presupuestos.autorizar_base",
      { table: "obra_presupuestos", id: data.id },
    );

    const { error } = await supabase
      .from("obra_presupuestos")
      .update({
        estatus: "rechazada",
        rechazado_at: new Date().toISOString(),
        rechazado_por: userId,
        rechazo_motivo: data.motivo,
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);

    try {
      await notifyResidenteOC(supabase, {
        residenteId: pres.enviado_por,
        actorUserId: userId,
        obraId: pres.obra_id,
        tipo: "oc_presupuesto_rechazada",
        link: `/app/obras/${pres.obra_id}/presupuesto?tab=${pres.tipo === "adenda" ? "adendas" : "base"}&ver=${data.id}`,
        motivo: data.motivo,
      });
    } catch (e: any) {
      console.error("[notificaciones] oc_presupuesto_rechazada error", e?.message);
    }

    return { ok: true };
  });

// Reabrir OC rechazada: vuelve a borrador para editar
export const reabrirPresupuesto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: pres } = await supabase
      .from("obra_presupuestos")
      .select("obra_id, tipo, estatus")
      .eq("id", data.id)
      .single();
    if (!pres) throw new Error("Presupuesto no encontrado");
    if (pres.estatus !== "rechazada")
      throw new Error("Solo presupuestos rechazados se pueden reabrir");
    if (pres.tipo === "adenda") await validarSinOrdenCambioAbierta(supabase, pres.obra_id, data.id);

    await requirePermission(
      supabase,
      userId,
      pres.tipo === "adenda" ? "presupuestos.crear_oc" : "presupuestos.crear_base",
      { table: "obra_presupuestos", id: data.id },
    );

    const { error } = await supabase
      .from("obra_presupuestos")
      .update({
        estatus: "borrador",
        rechazado_at: null,
        rechazado_por: null,
        rechazo_motivo: null,
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const eliminarPresupuesto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: p } = await supabase
      .from("obra_presupuestos")
      .select("estatus, tipo, obra_id")
      .eq("id", data.id)
      .single();
    if (!p) throw new Error("Presupuesto no encontrado");
    await requirePermission(
      supabase,
      userId,
      p.tipo === "adenda" ? "presupuestos.eliminar_oc" : "presupuestos.eliminar_base",
      { table: "obra_presupuestos", id: data.id },
    );
    if (p.estatus === "autorizado")
      throw new Error("No se puede eliminar un presupuesto autorizado");
    if (p.estatus === "solicitada")
      throw new Error("No se puede eliminar una OC en solicitud. Rechaza primero.");

    const { error } = await supabase.from("obra_presupuestos").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Parsea un .xlsx base64 y devuelve los renglones detectados (sin guardar). */
export const parsearExcelPresupuesto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ fileBase64: z.string().min(1).max(20_000_000) }).parse(d),
  )
  .handler(async ({ data }) => {
    const XLSX = await import("xlsx");
    const buffer = Uint8Array.from(atob(data.fileBase64), (c) => c.charCodeAt(0));
    const wb = XLSX.read(buffer, { type: "array" });
    const hojaPresupuesto = wb.SheetNames.find(
      (nombre) => nombre.toLocaleLowerCase() === "presupuesto",
    );
    if (!hojaPresupuesto) throw new Error('El archivo debe incluir una hoja llamada "Presupuesto"');
    const ws = wb.Sheets[hojaPresupuesto];
    const norm = (s: unknown) =>
      String(s ?? "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
    const values = XLSX.utils.sheet_to_json<unknown[]>(ws, {
      header: 1,
      defval: null,
      blankrows: true,
    });
    const aliases = {
      clave: ["clave", "codigo", "clave wbs"],
      concepto: ["concepto"],
      unidad: ["unidad"],
      cantidad: ["cantidad"],
      precio_unitario: ["pu", "precio", "precio unitario", "p unitario"],
    };
    const headerIndex = values.findIndex((row) =>
      row.some((value) => Object.values(aliases).flat().includes(norm(value))),
    );
    const hasHeader = headerIndex >= 0;
    const dataStart = hasHeader ? headerIndex + 1 : 0;
    const headers = hasHeader ? values[headerIndex].map(norm) : [];
    const columnIndex = (names: string[]) => headers.findIndex((header) => names.includes(header));
    const columns = Object.fromEntries(
      Object.entries(aliases).map(([key, names]) => [key, columnIndex(names)]),
    ) as Record<keyof typeof aliases, number>;
    const requiredMissing = hasHeader && columns.concepto < 0 ? ["Concepto"] : [];
    if (requiredMissing.length) {
      const found = values[headerIndex].filter((value) => value != null && String(value).trim());
      throw new Error(
        `Faltan columnas requeridas: ${requiredMissing.join(", ")}. Encabezados detectados: ${found.join(", ") || "ninguno"}.`,
      );
    }
    const firstSheetRow = ws["!ref"] ? XLSX.utils.decode_range(ws["!ref"]).s.r : 0;
    const normalized: RenglonInput[] = values.slice(dataStart)
      .map((row, rowIndex) => {
        const cell = (column: number) => column < 0 ? null : row[column] ?? null;
        const claveCell = ws[
          XLSX.utils.encode_cell({ r: firstSheetRow + dataStart + rowIndex, c: 0 })
        ];
        const clave = String(claveCell?.w ?? claveCell?.v ?? row[0] ?? "").trim();
        const numOrNull = (v: unknown): number | null => {
          if (v === null || v === undefined || v === "") return null;
          const n = Number(v);
          return Number.isFinite(n) ? n : null;
        };
        return {
          clave,
          concepto: String(cell(hasHeader ? columns.concepto : 1) ?? "").trim(),
          unidad: cell(hasHeader ? columns.unidad : 2) ? String(cell(hasHeader ? columns.unidad : 2)).trim() : null,
          cantidad: numOrNull(cell(hasHeader ? columns.cantidad : 3)),
          precio_unitario: numOrNull(cell(hasHeader ? columns.precio_unitario : 4)),
        };
      })
      .filter((r) => esClavePresupuesto(r.clave));
    const clavesOriginales = new Set(normalized.map((r) => r.clave));
    const renglones = completarJerarquiaPresupuesto(normalized);
    const subtitulosAgregados = renglones.filter(
      (r) => nivelDeClave(r.clave) === 2 && !clavesOriginales.has(r.clave),
    ).length;
    return { renglones, subtitulosAgregados };
  });

/** Parsea un PDF (base64) con IA y devuelve los renglones detectados (sin guardar). */
export const parsearPdfPresupuesto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        fileBase64: z.string().min(1).max(30_000_000),
        mimeType: z.string().default("application/pdf"),
        filename: z.string().default("presupuesto.pdf"),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("LOVABLE_API_KEY no configurada");

    const systemPrompt = `Eres un asistente que extrae partidas de un presupuesto de obra desde un PDF.
Devuelve ÚNICAMENTE partidas como filas planas con una clave WBS jerárquica (ej. "1", "1.1", "1.1.1").
Reglas:
- Usa la numeración/clave que aparezca en el PDF; si no existe, genera claves WBS coherentes (1, 1.1, 1.2, 2, 2.1...).
- Concepto: descripción de la partida.
- Unidad: unidad de medida (m2, m3, pza, ml, lote, etc.) o null.
- Cantidad y precio_unitario: números (sin comas ni símbolos) o null si es un grupo/encabezado.
- No incluyas totales, subtotales, IVA ni renglones vacíos.
- Devuelve todas las partidas encontradas.`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "google/gemini-3.6-flash",
        messages: [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: [
              { type: "text", text: "Extrae las partidas del presupuesto en este PDF." },
              {
                type: "file",
                file: {
                  filename: data.filename,
                  file_data: `data:${data.mimeType};base64,${data.fileBase64}`,
                },
              },
            ],
          },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "guardar_partidas",
              description: "Guarda las partidas extraídas del presupuesto",
              parameters: {
                type: "object",
                properties: {
                  renglones: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        clave: { type: "string" },
                        concepto: { type: "string" },
                        unidad: { type: ["string", "null"] },
                        cantidad: { type: ["number", "null"] },
                        precio_unitario: { type: ["number", "null"] },
                      },
                      required: ["clave", "concepto"],
                      additionalProperties: false,
                    },
                  },
                },
                required: ["renglones"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "guardar_partidas" } },
      }),
    });

    if (response.status === 429)
      throw new Error("Límite de solicitudes de IA alcanzado. Intenta más tarde.");
    if (response.status === 402)
      throw new Error("Créditos de IA agotados. Agrega créditos en el workspace.");
    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Error de IA (${response.status}): ${body.slice(0, 300)}`);
    }

    const json = (await response.json()) as any;
    const call = json?.choices?.[0]?.message?.tool_calls?.[0];
    if (!call?.function?.arguments) {
      throw new Error("La IA no devolvió partidas. Intenta con otro archivo.");
    }
    let parsed: { renglones?: unknown } = {};
    try {
      parsed = JSON.parse(call.function.arguments);
    } catch {
      throw new Error("Respuesta de IA inválida");
    }
    const arr = Array.isArray(parsed.renglones) ? parsed.renglones : [];
    const renglones: RenglonInput[] = arr
      .map((r: any) => ({
        clave: String(r?.clave ?? "").trim(),
        concepto: String(r?.concepto ?? "").trim(),
        unidad: r?.unidad ? String(r.unidad).trim() : null,
        cantidad:
          r?.cantidad === null || r?.cantidad === undefined || r?.cantidad === ""
            ? null
            : Number.isFinite(Number(r.cantidad))
              ? Number(r.cantidad)
              : null,
        precio_unitario:
          r?.precio_unitario === null ||
          r?.precio_unitario === undefined ||
          r?.precio_unitario === ""
            ? null
            : Number.isFinite(Number(r.precio_unitario))
              ? Number(r.precio_unitario)
              : null,
      }))
      .filter((r: RenglonInput) => r.clave && r.concepto);

    return { renglones };
  });

/** Genera la plantilla .xlsx en base64. */
export const descargarPlantillaPresupuesto = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const XLSX = await import("xlsx");
    const wb = XLSX.utils.book_new();
    const data = [
      ["Clave", "Concepto", "Unidad", "Cantidad", "PU"],
      ["1", "Preliminares", "", "", ""],
      ["1.1", "Preparación del terreno", "", "", ""],
      ["1.1.1", "Trazo y nivelación", "m2", 100, 50],
      ["1.1.2", "Limpieza del terreno", "m2", 100, 20],
      ["2", "Cimentación", "", "", ""],
      ["2.1", "Excavación", "", "", ""],
      ["2.1.1", "Excavación de cepas", "m3", 50, 250],
    ];
    const ws = XLSX.utils.aoa_to_sheet(data);
    ws["!cols"] = [{ wch: 12 }, { wch: 40 }, { wch: 10 }, { wch: 12 }, { wch: 12 }];
    XLSX.utils.book_append_sheet(wb, ws, "Presupuesto");
    const b64 = XLSX.write(wb, { type: "base64", bookType: "xlsx" });
    return { fileBase64: b64 as string };
  });

// ============================================================
// Órdenes de cambio + presupuesto vigente
// ============================================================

async function loadBaseYOcs(supabase: any, obraId: string, opciones?: { antesDeNumero?: number }) {
  const { data: presupuestos, error } = await supabase
    .from("obra_presupuestos")
    .select("id, tipo, numero, nombre, descripcion, estatus, autorizado_at, autorizado_por")
    .eq("obra_id", obraId);
  if (error) throw new Error(error.message);

  const base = (presupuestos ?? []).find(
    (p: any) => p.tipo === "base" && p.estatus === "autorizado",
  );
  const ocs = (presupuestos ?? [])
    .filter(
      (p: any) =>
        p.tipo === "adenda" &&
        p.estatus === "autorizado" &&
        (opciones?.antesDeNumero == null || p.numero < opciones.antesDeNumero),
    )
    .sort((a: any, b: any) => a.numero - b.numero);

  let baseRenglones: RenglonBase[] = [];
  if (base) {
    const { data: r } = await supabase
      .from("obra_presupuesto_renglones")
      .select("*")
      .eq("presupuesto_id", base.id)
      .order("orden", { ascending: true });
    baseRenglones = (r ?? []).map((x: any) => ({
      clave: x.clave,
      concepto: x.concepto,
      unidad: x.unidad,
      cantidad: x.cantidad != null ? Number(x.cantidad) : null,
      precio_unitario: x.precio_unitario != null ? Number(x.precio_unitario) : null,
      importe: Number(x.importe ?? 0),
      es_grupo: !!x.es_grupo,
      nivel: x.nivel,
      parent_clave: x.parent_clave,
    }));
  }

  const ocsRenglones: RenglonOC[][] = [];
  for (const oc of ocs) {
    const { data: r } = await supabase
      .from("obra_presupuesto_renglones")
      .select("*")
      .eq("presupuesto_id", oc.id)
      .order("orden", { ascending: true });
    ocsRenglones.push(
      (r ?? [])
        .filter((x: any) => x.tipo_movimiento && x.tipo_movimiento !== "renglon")
        .map((x: any) => ({
          clave: x.clave,
          tipo_movimiento: x.tipo_movimiento,
          importe_delta: Number(x.importe_delta ?? 0),
          concepto: x.concepto,
          unidad: x.unidad,
          cantidad: x.cantidad != null ? Number(x.cantidad) : null,
          precio_unitario: x.precio_unitario != null ? Number(x.precio_unitario) : null,
        })),
    );
  }

  return { base, ocs, baseRenglones, ocsRenglones };
}

export type ValoresComparativo = {
  cantidad: number | null;
  precio_unitario: number | null;
  importe: number;
};
export type RenglonComparativoOC = {
  clave: string;
  concepto: string;
  unidad: string | null;
  tipo_movimiento: "modificacion" | "adicion" | "eliminacion";
  antes: ValoresComparativo | null;
  despues: ValoresComparativo | null;
  delta: number;
};

/**
 * Comparativo antes/después de una orden de cambio. "Antes" es el presupuesto
 * vigente con el base y las OC autorizadas anteriores a esta (por número).
 */
export const getComparativoOC = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: oc, error } = await supabase
      .from("obra_presupuestos")
      .select("id, obra_id, tipo, numero")
      .eq("id", data.id)
      .single();
    if (error) throw new Error(error.message);
    if (oc.tipo !== "adenda") throw new Error("Solo aplica a órdenes de cambio");

    const { data: movs, error: e2 } = await supabase
      .from("obra_presupuesto_renglones")
      .select("clave, concepto, unidad, cantidad, precio_unitario, tipo_movimiento, orden")
      .eq("presupuesto_id", data.id)
      .order("orden", { ascending: true });
    if (e2) throw new Error(e2.message);

    const { baseRenglones, ocsRenglones } = await loadBaseYOcs(supabase, oc.obra_id, {
      antesDeNumero: oc.numero,
    });
    const { vigente } = reconstruirVigente(baseRenglones, ocsRenglones);
    const previo = new Map(vigente.map((n) => [n.clave, n]));

    const num = (v: unknown) => (v == null ? null : Number(v));
    const valores = (cantidad: number | null, pu: number | null): ValoresComparativo => ({
      cantidad,
      precio_unitario: pu,
      importe: Number(cantidad ?? 0) * Number(pu ?? 0),
    });

    const renglones: RenglonComparativoOC[] = [];
    for (const m of (movs ?? []) as any[]) {
      const tipo = m.tipo_movimiento as RenglonComparativoOC["tipo_movimiento"] | "renglon" | null;
      if (tipo !== "modificacion" && tipo !== "adicion" && tipo !== "eliminacion") continue;
      const nodo = previo.get(m.clave);
      if (nodo?.es_grupo) continue; // solo conceptos; las partidas se resumen en sus hijos
      const antes =
        tipo === "adicion" || !nodo ? null : valores(num(nodo.cantidad), num(nodo.precio_unitario));
      const despues =
        tipo === "eliminacion"
          ? null
          : valores(
              num(m.cantidad) ?? antes?.cantidad ?? null,
              num(m.precio_unitario) ?? antes?.precio_unitario ?? null,
            );
      renglones.push({
        clave: m.clave,
        concepto: m.concepto || nodo?.concepto || "",
        unidad: m.unidad ?? nodo?.unidad ?? null,
        tipo_movimiento: tipo,
        antes,
        despues,
        delta: (despues?.importe ?? 0) - (antes?.importe ?? 0),
      });
    }

    const totalAntes = renglones.reduce((s, r) => s + (r.antes?.importe ?? 0), 0);
    const totalDespues = renglones.reduce((s, r) => s + (r.despues?.importe ?? 0), 0);
    return { renglones, totalAntes, totalDespues, totalDelta: totalDespues - totalAntes };
  });

export const getVigente = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({ obraId: z.string().uuid(), incluirAcumuladoEstimado: z.boolean().optional() })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { base, baseRenglones, ocsRenglones } = await loadBaseYOcs(supabase, data.obraId);
    if (!base) return { vigente: [], montoTotal: 0, hasBase: false };
    const { vigente, montoTotal } = reconstruirVigente(baseRenglones, ocsRenglones);
    let acumuladoEstimadoPrevio: Record<string, number> = {};
    let clavesEstimadas: Record<string, boolean> = {};

    if (data.incluirAcumuladoEstimado) {
      const semanaActual = calcularSemana(new Date()).inicio;
      const { data: estimaciones, error: estimacionesError } = await supabase
        .from("obra_estimaciones")
        .select("id, semana_inicio")
        .eq("obra_id", data.obraId);
      if (estimacionesError) throw new Error(estimacionesError.message);

      const estimacionesPrevias = new Set(
        (estimaciones ?? [])
          .filter((estimacion: { semana_inicio: string }) => estimacion.semana_inicio < semanaActual)
          .map((estimacion: { id: string }) => estimacion.id),
      );
      const estimacionIds = (estimaciones ?? []).map((estimacion: { id: string }) => estimacion.id);
      const idsPrevios = [...estimacionesPrevias];
      const idsNoPrevios = estimacionIds.filter((id: string) => !estimacionesPrevias.has(id));

      if (idsPrevios.length) {
        const { data: renglonesEstimados, error: renglonesError } = await supabase
          .from("obra_estimacion_renglones")
          .select("renglon_clave, cantidad_ejecutada")
          .in("estimacion_id", idsPrevios);
        if (renglonesError) throw new Error(renglonesError.message);

        for (const renglon of renglonesEstimados ?? []) {
          const cantidadEjecutada = Number(renglon.cantidad_ejecutada ?? 0);
          if (cantidadEjecutada > 0) clavesEstimadas[renglon.renglon_clave] = true;
          acumuladoEstimadoPrevio[renglon.renglon_clave] =
            (acumuladoEstimadoPrevio[renglon.renglon_clave] ?? 0) +
            cantidadEjecutada;
        }
      }

      if (idsNoPrevios.length) {
        const { data: renglonesEstimados, error: renglonesError } = await supabase
          .from("obra_estimacion_renglones")
          .select("renglon_clave, cantidad_ejecutada")
          .in("estimacion_id", idsNoPrevios);
        if (renglonesError) throw new Error(renglonesError.message);

        for (const renglon of renglonesEstimados ?? []) {
          if (Number(renglon.cantidad_ejecutada ?? 0) > 0) {
            clavesEstimadas[renglon.renglon_clave] = true;
          }
        }
      }
    }

    return { vigente, montoTotal, hasBase: true, acumuladoEstimadoPrevio, clavesEstimadas };
  });

// ============================================================
// Versiones del presupuesto base
// ============================================================
// Cada orden de cambio autorizada produce una versión nueva del presupuesto
// base. La versión 0 es el base autorizado original y la versión k resulta de
// aplicar las primeras k órdenes autorizadas (por número). Las versiones se
// reconstruyen a partir de los renglones, que ya no cambian una vez autorizados.

export type VersionPresupuestoBase = {
  version: number;
  presupuestoId: string;
  ordenCambioNumero: number | null;
  nombre: string;
  descripcion: string | null;
  autorizadoAt: string | null;
  autorizadoPor: string | null;
  montoTotal: number;
  delta: number;
};

export const getVersionesPresupuestoBase = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ obraId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { base, ocs, baseRenglones, ocsRenglones } = await loadBaseYOcs(supabase, data.obraId);
    if (!base) return { versiones: [] as VersionPresupuestoBase[], versionActual: null };

    const montos = montosVersionesBase(baseRenglones, ocsRenglones);
    const fuentes = [base, ...ocs];

    const autorIds = [...new Set(fuentes.map((p: any) => p.autorizado_por).filter(Boolean))];
    const nombres = new Map<string, string>();
    if (autorIds.length) {
      const { data: perfiles } = await supabase
        .from("profiles")
        .select("id, nombre_completo")
        .in("id", autorIds);
      for (const pf of perfiles ?? []) nombres.set(pf.id, pf.nombre_completo);
    }

    const versiones: VersionPresupuestoBase[] = fuentes.map((p: any, i: number) => ({
      version: i,
      presupuestoId: p.id,
      ordenCambioNumero: p.tipo === "adenda" ? p.numero : null,
      nombre: p.nombre,
      descripcion: p.descripcion ?? null,
      autorizadoAt: p.autorizado_at ?? null,
      autorizadoPor: p.autorizado_por ? (nombres.get(p.autorizado_por) ?? null) : null,
      montoTotal: montos[i],
      delta: i === 0 ? 0 : montos[i] - montos[i - 1],
    }));

    return { versiones, versionActual: versiones.length - 1 };
  });

export const getVersionPresupuestoBase = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({ obraId: z.string().uuid(), version: z.number().int().min(0).optional() })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { base, baseRenglones, ocsRenglones } = await loadBaseYOcs(supabase, data.obraId);
    if (!base) return { vigente: [], montoTotal: 0, hasBase: false, version: null };
    const ultima = ocsRenglones.length;
    const version = Math.min(data.version ?? ultima, ultima);
    const { vigente, montoTotal } = reconstruirVigente(
      baseRenglones,
      ocsRenglones.slice(0, version),
    );
    return { vigente, montoTotal, hasBase: true, version, esActual: version === ultima };
  });

const ocInputSchema = z.object({
  clave: z.string().trim().min(1).max(50),
  tipo_movimiento: z.enum(["modificacion", "adicion", "eliminacion"]),
  concepto: z.string().trim().optional(),
  unidad: z.string().trim().max(20).nullable().optional(),
  cantidad: z.number().finite().nullable().optional(),
  precio_unitario: z.number().finite().nullable().optional(),
});

export const guardarRenglonesOC = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        presupuestoId: z.string().uuid(),
        renglones: z.array(ocInputSchema).max(2000),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await requirePermission(supabase, userId, "presupuestos.crear_oc", {
      table: "obra_presupuestos",
      id: data.presupuestoId,
    });

    const { data: presupuesto } = await supabase
      .from("obra_presupuestos")
      .select("id, obra_id, tipo, estatus")
      .eq("id", data.presupuestoId)
      .single();
    if (!presupuesto) throw new Error("Presupuesto no encontrado");
    if (presupuesto.tipo !== "adenda")
      throw new Error("Este endpoint es solo para órdenes de cambio");
    // Se puede editar en borrador y mientras espera autorización, hasta que el director decida.
    if (presupuesto.estatus !== "borrador" && presupuesto.estatus !== "solicitada")
      throw new Error("La orden de cambio ya fue autorizada o rechazada y no se puede editar.");

    // Reconstruir el vigente SIN incluir esta OC (aunque no esté autorizada, igual la excluimos)
    const { baseRenglones, ocsRenglones } = await loadBaseYOcs(supabase, presupuesto.obra_id);
    const { vigente } = reconstruirVigente(baseRenglones, ocsRenglones);

    const { renglones, errores, montoDelta } = procesarOrdenCambio(
      vigente,
      data.renglones as OCInput[],
    );
    if (errores.length > 0) {
      throw new Error(
        `Errores en ${errores.length} renglón(es): ${errores
          .slice(0, 3)
          .map((e) => `${e.clave || "(s/c)"}: ${e.errores.join(", ")}`)
          .join(" | ")}`,
      );
    }

    await validarEliminacionesEstimadas(
      supabase,
      presupuesto.obra_id,
      renglones.filter((r) => r.tipo_movimiento === "eliminacion").map((r) => r.clave),
    );

    const { error: delErr } = await supabase
      .from("obra_presupuesto_renglones")
      .delete()
      .eq("presupuesto_id", data.presupuestoId);
    if (delErr) throw new Error(delErr.message);

    if (renglones.length > 0) {
      const rows = renglones.map((r) => ({
        presupuesto_id: data.presupuestoId,
        clave: r.clave,
        nivel: r.nivel,
        parent_clave: r.parent_clave,
        concepto: r.concepto,
        unidad: r.unidad,
        cantidad: r.cantidad,
        precio_unitario: r.precio_unitario,
        importe:
          r.tipo_movimiento === "adicion" || r.tipo_movimiento === "modificacion"
            ? Number(r.cantidad ?? 0) * Number(r.precio_unitario ?? 0)
            : 0,
        importe_delta: r.importe_delta,
        tipo_movimiento: r.tipo_movimiento,
        es_grupo: false,
        orden: r.orden,
      }));
      const { error: insErr } = await supabase.from("obra_presupuesto_renglones").insert(rows);
      if (insErr) throw new Error(insErr.message);
    }

    const { error: updErr } = await supabase
      .from("obra_presupuestos")
      .update({ monto_total: montoDelta })
      .eq("id", data.presupuestoId);
    if (updErr) throw new Error(updErr.message);

    // Si la OC ya estaba en autorización, avisar a quien autoriza que cambió.
    if (presupuesto.estatus === "solicitada") {
      try {
        await notifySupervisoresOC(supabase, {
          userId,
          obraId: presupuesto.obra_id,
          tipo: "oc_presupuesto_modificada",
          link: `/app/obras/${presupuesto.obra_id}/presupuesto?tab=adendas&ver=${data.presupuestoId}`,
        });
      } catch (e: any) {
        console.error("[notificaciones] oc_presupuesto_modificada error", e?.message);
      }
    }

    return { ok: true, montoDelta, renglonesCount: renglones.length };
  });
