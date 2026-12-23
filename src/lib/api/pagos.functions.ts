import { requirePermission } from "@/lib/permisos/require";
import { createServerFn } from "@/lib/server-fn";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { facturasSchema, type ComplementoFactura, type OrigenPago } from "@/lib/facturas-pago";

async function getCtx(supabase: any, userId: string) {
  const { data: profile } = await supabase
    .from("profiles")
    .select("company_id")
    .eq("id", userId)
    .maybeSingle();
  if (!profile?.company_id) throw new Error("Sin empresa");
  const { data: roles } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("company_id", profile.company_id);
  const roleSet = new Set<string>((roles ?? []).map((r: { role: string }) => r.role));
  return { companyId: profile.company_id as string, roles: roleSet };
}

function assertPayer(roles: Set<string>) {
  if (!roles.has("director") && !roles.has("administrativo")) {
    throw new Error("No tienes permisos para registrar pagos");
  }
}

const metodoEnum = z.enum(["efectivo", "transferencia", "cheque"]);

const SELECT_FACTURAS =
  "facturas:pago_facturas(id, uuid_fiscal, serie_folio, nombre_emisor, total, metodo_pago, pdf_path, pdf_nombre, xml_path, xml_nombre)";

/** Pone en cada factura de los pagos sus complementos de pago. */
async function agregarComplementos<P extends { facturas: { uuid_fiscal: string }[] }>(
  companyId: string,
  pagos: P[],
) {
  type Factura = P["facturas"][number] & { complementos: ComplementoFactura[] };
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { conComplementos } = await import("@/lib/facturas-pago.server");
  const facturas: Factura[] = await conComplementos(
    supabaseAdmin,
    companyId,
    pagos.flatMap((p): P["facturas"][number][] => p.facturas),
  );
  let i = 0;
  return pagos.map(({ facturas: propias, ...p }) => ({
    ...p,
    facturas: propias.map(() => facturas[i++]),
  }));
}

const registrarOCSchema = z.object({
  ocId: z.string().uuid(),
  cuentaId: z.string().uuid(),
  monto: z.number().positive(),
  metodo: metodoEnum,
  fecha: z.string().min(10).max(10),
  referencia: z.string().trim().max(120).optional().nullable(),
  notas: z.string().trim().max(500).optional().nullable(),
  facturas: facturasSchema.default([]),
  /** Registra el pago sin facturas y activa los recordatorios cada hora. */
  urgenteSinFactura: z.boolean().default(false),
});

export const registrarPagoOC = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => registrarOCSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { companyId, roles } = await getCtx(supabase, userId);
    assertPayer(roles);
    await requirePermission(supabase, userId, "cxp.registrar_pago", {
      table: "ordenes_compra",
      id: data.ocId,
    });

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Lee cuenta
    const { data: cuenta, error: cErr } = await supabaseAdmin
      .from("cuentas")
      .select("id, company_id, tipo, activa, saldo_actual, nombre")
      .eq("id", data.cuentaId)
      .maybeSingle();
    if (cErr) throw new Error(cErr.message);
    if (!cuenta || cuenta.company_id !== companyId) throw new Error("Cuenta no encontrada");
    if (!cuenta.activa) throw new Error("La cuenta está inactiva");

    if (cuenta.tipo === "caja_fuerte" && data.metodo !== "efectivo") {
      throw new Error("La caja fuerte solo admite pagos en efectivo");
    }
    if (cuenta.tipo === "bancaria" && data.metodo === "efectivo") {
      throw new Error("Las cuentas bancarias no admiten pagos en efectivo");
    }

    // Lee OC
    const { data: oc, error: ocErr } = await supabaseAdmin
      .from("ordenes_compra")
      .select(
        "id, company_id, folio, total, monto_pagado, estatus, proveedor:terceros(razon_social)",
      )
      .eq("id", data.ocId)
      .maybeSingle();
    if (ocErr) throw new Error(ocErr.message);
    if (!oc || oc.company_id !== companyId) throw new Error("OC no encontrada");
    if (!["autorizada", "enviada", "recibida_parcial", "recibida"].includes(oc.estatus)) {
      throw new Error("Solo se pueden pagar OCs autorizadas, enviadas o recibidas");
    }

    const total = Number(oc.total);
    const pagado = Number(oc.monto_pagado);
    const pendiente = +(total - pagado).toFixed(2);
    if (data.monto > pendiente + 0.01) {
      throw new Error(`El monto (${data.monto}) excede el saldo pendiente (${pendiente})`);
    }

    const proveedorNombre =
      (oc.proveedor as { razon_social?: string } | null)?.razon_social ?? "Proveedor";
    const concepto = `Pago OC ${oc.folio} · ${proveedorNombre}`;

    const { prepararFacturas, guardarFacturas, completarPagosCubiertos } =
      await import("@/lib/facturas-pago.server");
    const origen = { tipo: "oc" as const, id: data.ocId };
    const preparadas = await prepararFacturas(supabaseAdmin, {
      companyId,
      userId,
      origen,
      monto: data.monto,
      facturas: data.facturas,
      urgente: data.urgenteSinFactura,
    });

    // 1. Insert pago
    const { data: pago, error: pErr } = await supabaseAdmin
      .from("pagos")
      .insert({
        company_id: companyId,
        cuenta_id: data.cuentaId,
        fecha: data.fecha,
        monto: data.monto,
        metodo: data.metodo,
        referencia: data.referencia || null,
        concepto,
        notas: data.notas || null,
        origen_tipo: "oc",
        origen_id: data.ocId,
        creado_por: userId,
        factura_estatus: preparadas.estatus,
      })
      .select("id")
      .single();
    if (pErr) throw new Error(pErr.message);

    // 1b. Facturas (si el pago se revierte, se borran en cascada)
    try {
      await guardarFacturas(supabaseAdmin, {
        companyId,
        userId,
        origen,
        pagoId: pago.id,
        facturas: preparadas.facturas,
      });
    } catch (e) {
      await supabaseAdmin.from("pagos").delete().eq("id", pago.id);
      throw e;
    }

    // 2. Insert movimiento
    const { data: mov, error: mErr } = await supabaseAdmin
      .from("cuenta_movimientos")
      .insert({
        cuenta_id: data.cuentaId,
        company_id: companyId,
        fecha: data.fecha,
        tipo: "egreso",
        monto: data.monto,
        concepto,
        referencia: data.referencia || null,
        origen: "pago",
        origen_id: pago.id,
        creado_por: userId,
      })
      .select("id")
      .single();
    if (mErr) {
      await supabaseAdmin.from("pagos").delete().eq("id", pago.id);
      throw new Error(mErr.message);
    }

    // 3. Link movimiento al pago
    await supabaseAdmin.from("pagos").update({ cuenta_movimiento_id: mov.id }).eq("id", pago.id);

    // 4. Update saldo cuenta
    const nuevoSaldo = +(Number(cuenta.saldo_actual) - data.monto).toFixed(2);
    const { error: sErr } = await supabaseAdmin
      .from("cuentas")
      .update({ saldo_actual: nuevoSaldo })
      .eq("id", data.cuentaId);
    if (sErr) {
      await supabaseAdmin.from("cuenta_movimientos").delete().eq("id", mov.id);
      await supabaseAdmin.from("pagos").delete().eq("id", pago.id);
      throw new Error(sErr.message);
    }

    // 5. Update OC
    const nuevoPagado = +(pagado + data.monto).toFixed(2);
    const nuevoEstado: "parcial" | "pagado" = nuevoPagado >= total - 0.01 ? "pagado" : "parcial";
    const updateOC: {
      monto_pagado: number;
      estado_pago: "parcial" | "pagado";
      pagada_at?: string;
    } = {
      monto_pagado: nuevoPagado,
      estado_pago: nuevoEstado,
    };
    if (nuevoEstado === "pagado") updateOC.pagada_at = new Date().toISOString();

    const { error: ocUpdErr } = await supabaseAdmin
      .from("ordenes_compra")
      .update(updateOC)
      .eq("id", data.ocId);
    if (ocUpdErr) {
      // rollback
      await supabaseAdmin
        .from("cuentas")
        .update({ saldo_actual: cuenta.saldo_actual })
        .eq("id", data.cuentaId);
      await supabaseAdmin.from("cuenta_movimientos").delete().eq("id", mov.id);
      await supabaseAdmin.from("pagos").delete().eq("id", pago.id);
      throw new Error(ocUpdErr.message);
    }

    // El pago ya quedó: un fallo aquí no debe reportarse como pago fallido.
    if (preparadas.facturas.length) {
      await completarPagosCubiertos(supabaseAdmin, companyId, origen).catch(console.error);
    }

    return { id: pago.id };
  });

export const listPagosOC = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ ocId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { companyId, roles } = await getCtx(supabase, userId);
    if (!roles.has("director") && !roles.has("administrativo")) {
      throw new Error("No tienes permisos");
    }

    const { data: rows, error } = await supabase
      .from("pagos")
      .select(
        `id, fecha, monto, metodo, referencia, concepto, notas, cancelado_at, created_at, factura_estatus, cuenta:cuentas(id, nombre, tipo), ${SELECT_FACTURAS}`,
      )
      .eq("company_id", companyId)
      .eq("origen_tipo", "oc")
      .eq("origen_id", data.ocId)
      .is("cancelado_at", null)
      .order("fecha", { ascending: false })
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return agregarComplementos(companyId, rows ?? []);
  });

export const cancelarPagoOC = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ pagoId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requirePermission(context.supabase, context.userId, "cxp.cancelar_pago", {
      table: "pagos",
      id: data.pagoId,
    });
    const { supabase, userId } = context;
    const { companyId, roles } = await getCtx(supabase, userId);
    if (!roles.has("director")) throw new Error("Solo el director puede cancelar pagos");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: pago, error } = await supabase
      .from("pagos")
      .select(
        "id, company_id, cuenta_id, monto, origen_tipo, origen_id, cuenta_movimiento_id, cancelado_at",
      )
      .eq("id", data.pagoId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!pago || pago.company_id !== companyId) throw new Error("Pago no encontrado");
    if (pago.cancelado_at) throw new Error("El pago ya está cancelado");
    if (pago.origen_tipo !== "oc") throw new Error("Tipo de pago no soportado para cancelación");

    // Restaurar saldo
    const { data: cuenta } = await supabaseAdmin
      .from("cuentas")
      .select("saldo_actual")
      .eq("id", pago.cuenta_id)
      .maybeSingle();
    if (cuenta) {
      const nuevoSaldo = +(Number(cuenta.saldo_actual) + Number(pago.monto)).toFixed(2);
      await supabaseAdmin
        .from("cuentas")
        .update({ saldo_actual: nuevoSaldo })
        .eq("id", pago.cuenta_id);
    }

    // Borrar movimiento
    if (pago.cuenta_movimiento_id) {
      await supabaseAdmin.from("cuenta_movimientos").delete().eq("id", pago.cuenta_movimiento_id);
    }

    // Restaurar OC
    const { data: oc } = await supabaseAdmin
      .from("ordenes_compra")
      .select("total, monto_pagado")
      .eq("id", pago.origen_id)
      .maybeSingle();
    if (oc) {
      const nuevoPagado = +(Number(oc.monto_pagado) - Number(pago.monto)).toFixed(2);
      const total = Number(oc.total);
      const nuevoEstado =
        nuevoPagado <= 0.01 ? "pendiente" : nuevoPagado >= total - 0.01 ? "pagado" : "parcial";
      await supabaseAdmin
        .from("ordenes_compra")
        .update({
          monto_pagado: Math.max(0, nuevoPagado),
          estado_pago: nuevoEstado,
          pagada_at: nuevoEstado === "pagado" ? new Date().toISOString() : null,
        })
        .eq("id", pago.origen_id);
    }

    // Marcar pago como cancelado (mantenemos historial)
    await supabaseAdmin
      .from("pagos")
      .update({
        cancelado_at: new Date().toISOString(),
        cancelado_por: userId,
      })
      .eq("id", pago.id);

    return { ok: true };
  });

// ============================================================
// Saldos por proveedor
// ============================================================

export const getSaldosProveedores = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { companyId, roles } = await getCtx(supabase, userId);
    if (!roles.has("director") && !roles.has("administrativo")) {
      throw new Error("No tienes permisos");
    }
    await requirePermission(supabase, userId, "cxp.ver");

    // OCs con saldo pendiente
    const { data: ocs, error } = await supabase
      .from("ordenes_compra")
      .select(
        "id, proveedor_id, total, monto_pagado, estado_pago, estatus, proveedor:terceros(id, razon_social)",
      )
      .eq("company_id", companyId)
      .in("estatus", ["autorizada", "enviada", "recibida_parcial", "recibida"])
      .neq("estado_pago", "pagado");
    if (error) throw new Error(error.message);

    const map = new Map<
      string,
      {
        proveedor_id: string;
        razon_social: string;
        total_ordenado: number;
        total_pagado: number;
        saldo_pendiente: number;
        oc_pendientes_count: number;
      }
    >();

    for (const oc of ocs ?? []) {
      const prov = oc.proveedor as { id: string; razon_social: string } | null;
      if (!prov) continue;
      const key = prov.id;
      const cur = map.get(key) ?? {
        proveedor_id: prov.id,
        razon_social: prov.razon_social,
        total_ordenado: 0,
        total_pagado: 0,
        saldo_pendiente: 0,
        oc_pendientes_count: 0,
      };
      const total = Number(oc.total);
      const pagado = Number(oc.monto_pagado);
      cur.total_ordenado += total;
      cur.total_pagado += pagado;
      cur.saldo_pendiente += total - pagado;
      if (oc.estado_pago !== "pagado") cur.oc_pendientes_count += 1;
      map.set(key, cur);
    }

    return Array.from(map.values())
      .map((r) => ({
        ...r,
        total_ordenado: +r.total_ordenado.toFixed(2),
        total_pagado: +r.total_pagado.toFixed(2),
        saldo_pendiente: +r.saldo_pendiente.toFixed(2),
      }))
      .sort((a, b) => b.saldo_pendiente - a.saldo_pendiente);
  });

export const getDetalleSaldoProveedor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ proveedorId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { companyId, roles } = await getCtx(supabase, userId);
    if (!roles.has("director") && !roles.has("administrativo")) {
      throw new Error("No tienes permisos");
    }
    await requirePermission(supabase, userId, "cxp.ver");

    const { data: ocs, error } = await supabase
      .from("ordenes_compra")
      .select(
        "id, folio, total, monto_pagado, estado_pago, estatus, pagada_at, created_at, obra:obras(id, nombre)",
      )
      .eq("company_id", companyId)
      .eq("proveedor_id", data.proveedorId)
      .in("estatus", ["autorizada", "enviada", "recibida_parcial", "recibida"])
      .neq("estado_pago", "pagado")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return ocs ?? [];
  });

// ============================================================
// Cuentas por pagar (destajo estimaciones, etc.)
// ============================================================

export const listCxPDestajoPendientes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { companyId, roles } = await getCtx(supabase, userId);
    assertPayer(roles);
    await requirePermission(supabase, userId, "cxp.ver");

    const { data, error } = await supabase
      .from("cuentas_por_pagar")
      .select(
        "id, folio, fecha_emision, obra_id, beneficiario_nombre, concepto, monto_total, monto_pagado, estatus, origen_tipo, origen_id, obra:obras(id, nombre)",
      )
      .eq("company_id", companyId)
      .eq("beneficiario_tipo", "trabajador")
      .eq("origen_tipo", "destajo_estimacion")
      .in("estatus", ["pendiente", "parcial"])
      .is("cancelado_at", null)
      .order("fecha_emision", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map((r: any) => ({
      id: r.id,
      folio: r.folio,
      fecha_emision: r.fecha_emision,
      obra_id: r.obra_id,
      obra_nombre: r.obra?.nombre ?? null,
      beneficiario_nombre: r.beneficiario_nombre,
      concepto: r.concepto,
      monto_total: Number(r.monto_total),
      monto_pagado: Number(r.monto_pagado),
      saldo: +(Number(r.monto_total) - Number(r.monto_pagado)).toFixed(2),
      estatus: r.estatus,
      origen_tipo: r.origen_tipo,
      origen_id: r.origen_id,
    }));
  });

export const listCxPSubcontratoPendientes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { companyId, roles } = await getCtx(supabase, userId);
    assertPayer(roles);
    await requirePermission(supabase, userId, "cxp.ver");

    const { data, error } = await supabase
      .from("cuentas_por_pagar")
      .select(
        "id, folio, fecha_emision, obra_id, beneficiario_nombre, concepto, monto_total, monto_pagado, estatus, origen_tipo, origen_id, obra:obras(id, nombre)",
      )
      .eq("company_id", companyId)
      .eq("beneficiario_tipo", "tercero")
      .eq("origen_tipo", "subcontrato_estimacion")
      .in("estatus", ["pendiente", "parcial"])
      .is("cancelado_at", null)
      .order("fecha_emision", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map((r: any) => ({
      id: r.id,
      folio: r.folio,
      fecha_emision: r.fecha_emision,
      obra_id: r.obra_id,
      obra_nombre: r.obra?.nombre ?? null,
      beneficiario_nombre: r.beneficiario_nombre,
      concepto: r.concepto,
      monto_total: Number(r.monto_total),
      monto_pagado: Number(r.monto_pagado),
      saldo: +(Number(r.monto_total) - Number(r.monto_pagado)).toFixed(2),
      estatus: r.estatus,
      origen_tipo: r.origen_tipo,
      origen_id: r.origen_id,
    }));
  });

const registrarCxPSchema = z.object({
  cxpId: z.string().uuid(),
  cuentaId: z.string().uuid(),
  monto: z.number().positive(),
  metodo: metodoEnum,
  fecha: z.string().min(10).max(10),
  referencia: z.string().trim().max(120).optional().nullable(),
  notas: z.string().trim().max(500).optional().nullable(),
  facturas: facturasSchema.default([]),
  /** Registra el pago sin facturas y activa los recordatorios cada hora. */
  urgenteSinFactura: z.boolean().default(false),
});

export const registrarPagoCxP = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => registrarCxPSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { companyId, roles } = await getCtx(supabase, userId);
    assertPayer(roles);
    await requirePermission(supabase, userId, "cxp.registrar_pago", {
      table: "cuentas_por_pagar",
      id: data.cxpId,
    });

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Lee cuenta
    const { data: cuenta, error: cErr } = await supabaseAdmin
      .from("cuentas")
      .select("id, company_id, tipo, activa, saldo_actual, nombre")
      .eq("id", data.cuentaId)
      .maybeSingle();
    if (cErr) throw new Error(cErr.message);
    if (!cuenta || cuenta.company_id !== companyId) throw new Error("Cuenta no encontrada");
    if (!cuenta.activa) throw new Error("La cuenta está inactiva");

    if (cuenta.tipo === "caja_fuerte" && data.metodo !== "efectivo") {
      throw new Error("La caja fuerte solo admite pagos en efectivo");
    }
    if (cuenta.tipo === "bancaria" && data.metodo === "efectivo") {
      throw new Error("Las cuentas bancarias no admiten pagos en efectivo");
    }

    // Lee CxP
    const { data: cxp, error: cxpErr } = await supabaseAdmin
      .from("cuentas_por_pagar")
      .select(
        "id, company_id, obra_id, folio, beneficiario_nombre, beneficiario_tipo, beneficiario_id, origen_tipo, origen_id, monto_total, monto_pagado, estatus, cancelado_at",
      )
      .eq("id", data.cxpId)
      .maybeSingle();
    if (cxpErr) throw new Error(cxpErr.message);
    if (!cxp || cxp.company_id !== companyId) throw new Error("Cuenta por pagar no encontrada");
    if (cxp.cancelado_at) throw new Error("La cuenta por pagar está cancelada");
    if (cxp.estatus === "pagada") throw new Error("La cuenta por pagar ya está pagada");

    // Fondo de caja chica: solo se paga en efectivo desde caja fuerte
    if (cxp.origen_tipo === "caja_chica_fondo") {
      if (cuenta.tipo !== "caja_fuerte" || data.metodo !== "efectivo") {
        throw new Error("El fondo de caja chica solo se entrega en efectivo desde caja fuerte");
      }
    }

    // Gasto de obra: factura -> cuenta bancaria; nota/sin comprobante -> caja fuerte
    if (cxp.origen_tipo === "gasto_obra_factura" && cuenta.tipo !== "bancaria") {
      throw new Error("Los gastos de obra con factura deben pagarse desde una cuenta bancaria");
    }
    if (cxp.origen_tipo === "gasto_obra_nota" && cuenta.tipo !== "caja_fuerte") {
      throw new Error("Los gastos de obra con nota deben pagarse desde la caja fuerte");
    }

    const total = Number(cxp.monto_total);
    const pagado = Number(cxp.monto_pagado);
    const pendiente = +(total - pagado).toFixed(2);
    if (data.monto > pendiente + 0.01) {
      throw new Error(`El monto (${data.monto}) excede el saldo pendiente (${pendiente})`);
    }

    const concepto = `Pago CxP ${cxp.folio} · ${cxp.beneficiario_nombre}`;

    const { prepararFacturas, guardarFacturas, completarPagosCubiertos } =
      await import("@/lib/facturas-pago.server");
    const origen = { tipo: "cxp" as const, id: data.cxpId };
    const preparadas = await prepararFacturas(supabaseAdmin, {
      companyId,
      userId,
      origen,
      monto: data.monto,
      facturas: data.facturas,
      urgente: data.urgenteSinFactura,
    });

    // 1. Insert pago
    const { data: pago, error: pErr } = await supabaseAdmin
      .from("pagos")
      .insert({
        company_id: companyId,
        cuenta_id: data.cuentaId,
        fecha: data.fecha,
        monto: data.monto,
        metodo: data.metodo,
        referencia: data.referencia || null,
        concepto,
        notas: data.notas || null,
        origen_tipo: "cxp",
        origen_id: data.cxpId,
        creado_por: userId,
        factura_estatus: preparadas.estatus,
      })
      .select("id")
      .single();
    if (pErr) throw new Error(pErr.message);

    // 1b. Facturas (si el pago se revierte, se borran en cascada)
    try {
      await guardarFacturas(supabaseAdmin, {
        companyId,
        userId,
        origen,
        pagoId: pago.id,
        facturas: preparadas.facturas,
      });
    } catch (e) {
      await supabaseAdmin.from("pagos").delete().eq("id", pago.id);
      throw e;
    }

    // 2. Insert movimiento
    const { data: mov, error: mErr } = await supabaseAdmin
      .from("cuenta_movimientos")
      .insert({
        cuenta_id: data.cuentaId,
        company_id: companyId,
        fecha: data.fecha,
        tipo: "egreso",
        monto: data.monto,
        concepto,
        referencia: data.referencia || null,
        origen: "pago",
        origen_id: pago.id,
        creado_por: userId,
      })
      .select("id")
      .single();
    if (mErr) {
      await supabaseAdmin.from("pagos").delete().eq("id", pago.id);
      throw new Error(mErr.message);
    }

    // 3. Link movimiento al pago
    await supabaseAdmin.from("pagos").update({ cuenta_movimiento_id: mov.id }).eq("id", pago.id);

    // 4. Update saldo cuenta
    const nuevoSaldo = +(Number(cuenta.saldo_actual) - data.monto).toFixed(2);
    const { error: sErr } = await supabaseAdmin
      .from("cuentas")
      .update({ saldo_actual: nuevoSaldo })
      .eq("id", data.cuentaId);
    if (sErr) {
      await supabaseAdmin.from("cuenta_movimientos").delete().eq("id", mov.id);
      await supabaseAdmin.from("pagos").delete().eq("id", pago.id);
      throw new Error(sErr.message);
    }

    // 5. Update CxP
    const nuevoPagado = +(pagado + data.monto).toFixed(2);
    const nuevoEstado: "parcial" | "pagada" = nuevoPagado >= total - 0.01 ? "pagada" : "parcial";
    const { error: cxpUpdErr } = await supabaseAdmin
      .from("cuentas_por_pagar")
      .update({ monto_pagado: nuevoPagado, estatus: nuevoEstado })
      .eq("id", data.cxpId);
    if (cxpUpdErr) {
      await supabaseAdmin
        .from("cuentas")
        .update({ saldo_actual: cuenta.saldo_actual })
        .eq("id", data.cuentaId);
      await supabaseAdmin.from("cuenta_movimientos").delete().eq("id", mov.id);
      await supabaseAdmin.from("pagos").delete().eq("id", pago.id);
      throw new Error(cxpUpdErr.message);
    }

    // 6. Asiento contable doble partida: cargo a pasivo, abono a cuenta (banco / caja fuerte)
    const cuentaPasivo =
      cxp.beneficiario_tipo === "trabajador" && cxp.origen_tipo === "destajo_estimacion"
        ? "Cuentas por pagar - Contratistas destajo"
        : cxp.origen_tipo === "subcontrato_estimacion"
          ? "Cuentas por pagar - Subcontratistas"
          : cxp.origen_tipo === "nomina"
            ? "Nómina por pagar"
            : cxp.origen_tipo === "caja_chica_fondo"
              ? "Cuentas por pagar - Caja chica"
              : cxp.origen_tipo === "gasto_oficina"
                ? "Gastos de administración"
                : cxp.origen_tipo === "gasto_obra_factura" || cxp.origen_tipo === "gasto_obra_nota"
                  ? "Cuentas por pagar - Gastos de obra"
                  : "Cuentas por pagar";
    const cuentaActivo = cuenta.tipo === "bancaria" ? "Bancos" : "Caja fuerte";

    const asientoId = crypto.randomUUID();
    const renglones = [
      {
        company_id: companyId,
        asiento_id: asientoId,
        fecha: data.fecha,
        concepto,
        referencia: cxp.folio,
        origen_tipo: "pago_cxp",
        origen_id: pago.id,
        tipo_movimiento: "cargo",
        cuenta_contable: cuentaPasivo,
        monto: data.monto,
        creado_por: userId,
      },
      {
        company_id: companyId,
        asiento_id: asientoId,
        fecha: data.fecha,
        concepto,
        referencia: cxp.folio,
        origen_tipo: "pago_cxp",
        origen_id: pago.id,
        tipo_movimiento: "abono",
        cuenta_contable: cuentaActivo,
        monto: data.monto,
        creado_por: userId,
      },
    ];
    await supabaseAdmin.from("asientos_contables").insert(renglones);

    // 7b. Gasto de obra pagado -> marcar el gasto y notificar al residente
    if (
      (cxp.origen_tipo === "gasto_obra_factura" || cxp.origen_tipo === "gasto_obra_nota") &&
      nuevoEstado === "pagada" &&
      cxp.origen_id
    ) {
      const { data: gasto } = await supabaseAdmin
        .from("obra_gastos_directos")
        .select("id, folio, solicitado_por, obra_id")
        .eq("id", cxp.origen_id)
        .maybeSingle();
      if (gasto) {
        await supabaseAdmin
          .from("obra_gastos_directos")
          .update({ estatus: "pagado" })
          .eq("id", gasto.id);
        if (gasto.solicitado_por) {
          await supabaseAdmin.from("notificaciones").insert({
            user_id: gasto.solicitado_por,
            company_id: companyId,
            obra_id: gasto.obra_id,
            tipo: "gasto_obra_pagado",
            titulo: "Gasto de obra pagado",
            mensaje: `Se pagó ${gasto.folio} por $${data.monto.toFixed(2)}`,
            link: gasto.obra_id ? `/app/obras/${gasto.obra_id}/gastos-obra` : "/app",
          });
        }
      }
    }

    // 7. Hook por origen: caja chica fondo → marcar fondo como entregado y notificar
    if (cxp.origen_tipo === "caja_chica_fondo" && nuevoEstado === "pagada" && cxp.origen_id) {
      await supabaseAdmin
        .from("caja_chica_fondos")
        .update({
          estatus: "entregado",
          monto_entregado: nuevoPagado,
          entregado_por: userId,
          entregado_at: new Date().toISOString(),
        })
        .eq("id", cxp.origen_id);

      if (cxp.beneficiario_id) {
        await supabaseAdmin.from("notificaciones").insert({
          user_id: cxp.beneficiario_id,
          company_id: companyId,
          obra_id: cxp.obra_id,
          tipo: "caja_chica_fondo_entregado",
          titulo: "Fondo de caja chica entregado",
          mensaje: `Recibiste $${data.monto.toFixed(2)} en efectivo (${cxp.folio})`,
          link: cxp.obra_id ? `/app/obras/${cxp.obra_id}/caja-chica` : "/app",
        });
      }
    }

    // El pago ya quedó: un fallo aquí no debe reportarse como pago fallido.
    if (preparadas.facturas.length) {
      await completarPagosCubiertos(supabaseAdmin, companyId, origen).catch(console.error);
    }

    return { id: pago.id };
  });

// ============================================================
// Facturas de los pagos (PDF y XML)
// ============================================================

/** Lo que la ventana de pago necesita para saber si debe pedir facturas. */
export const getFacturasOrigen = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ origenTipo: z.enum(["oc", "cxp"]), origenId: z.string().uuid() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { companyId, roles } = await getCtx(supabase, userId);
    assertPayer(roles);
    await requirePermission(supabase, userId, "cxp.registrar_pago", {
      table: data.origenTipo === "oc" ? "ordenes_compra" : "cuentas_por_pagar",
      id: data.origenId,
    });
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { estadoFacturas } = await import("@/lib/facturas-pago.server");
    return estadoFacturas(supabaseAdmin, companyId, { tipo: data.origenTipo, id: data.origenId });
  });

/** Pagos sin factura (todos) y los últimos que ya la tienen. */
export const listPagosConFactura = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { companyId, roles } = await getCtx(supabase, userId);
    assertPayer(roles);
    await requirePermission(supabase, userId, "cxp.ver");

    const porEstatus = (estatus: "pendiente" | "completa") =>
      supabase
        .from("pagos")
        .select(`id, fecha, monto, concepto, factura_estatus, creado_por, ${SELECT_FACTURAS}`)
        .eq("company_id", companyId)
        .eq("factura_estatus", estatus)
        .is("cancelado_at", null)
        .order("created_at", { ascending: false });
    const [pendientes, completos] = await Promise.all([
      porEstatus("pendiente"),
      porEstatus("completa").limit(100),
    ]);
    const error = pendientes.error ?? completos.error;
    if (error) throw new Error(error.message);
    return agregarComplementos(companyId, [...(pendientes.data ?? []), ...(completos.data ?? [])]);
  });

/** Sube las facturas de un pago urgente; con eso se apagan los recordatorios. */
export const subirFacturasPago = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ pagoId: z.string().uuid(), facturas: facturasSchema.min(1) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { companyId, roles } = await getCtx(supabase, userId);
    assertPayer(roles);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: pago, error } = await supabaseAdmin
      .from("pagos")
      .select("id, company_id, origen_tipo, origen_id, factura_estatus, cancelado_at")
      .eq("id", data.pagoId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!pago || pago.company_id !== companyId) throw new Error("Pago no encontrado");
    if (pago.cancelado_at) throw new Error("El pago está cancelado");
    if (pago.factura_estatus !== "pendiente") {
      throw new Error("Este pago no tiene facturas pendientes");
    }
    const origen = { tipo: pago.origen_tipo as OrigenPago, id: pago.origen_id };
    await requirePermission(supabase, userId, "cxp.registrar_pago", {
      table: origen.tipo === "oc" ? "ordenes_compra" : "cuentas_por_pagar",
      id: origen.id,
    });

    const { validarFacturas, guardarFacturas, completarPagosCubiertos } =
      await import("@/lib/facturas-pago.server");
    const facturas = await validarFacturas(supabaseAdmin, companyId, userId, data.facturas);
    await guardarFacturas(supabaseAdmin, {
      companyId,
      userId,
      origen,
      pagoId: pago.id,
      facturas,
    });
    const { error: uErr } = await supabaseAdmin
      .from("pagos")
      .update({ factura_estatus: "completa" })
      .eq("id", pago.id);
    if (uErr) {
      // Sin esto, el reintento chocaría con las facturas ya guardadas.
      await supabaseAdmin.from("pago_facturas").delete().eq("pago_id", pago.id);
      throw new Error(uErr.message);
    }
    await completarPagosCubiertos(supabaseAdmin, companyId, origen).catch(console.error);
    return { ok: true };
  });

// ============================================================
// CxP de caja chica pendientes (fondos + reembolsos enviado_admin)
// ============================================================

export const listCxPCajaChicaFondoPendientes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { companyId, roles } = await getCtx(supabase, userId);
    assertPayer(roles);
    await requirePermission(supabase, userId, "cxp.ver");

    // 1) Fondos pendientes (CxP con origen caja_chica_fondo)
    const { data: cxpRows, error } = await supabase
      .from("cuentas_por_pagar")
      .select(
        "id, folio, fecha_emision, obra_id, beneficiario_id, beneficiario_nombre, concepto, monto_total, monto_pagado, estatus, origen_tipo, origen_id, obra:obras(id, nombre)",
      )
      .eq("company_id", companyId)
      .eq("origen_tipo", "caja_chica_fondo")
      .in("estatus", ["pendiente", "parcial"])
      .is("cancelado_at", null)
      .order("fecha_emision", { ascending: false });
    if (error) throw new Error(error.message);

    const fondos = (cxpRows ?? []).map((r: any) => ({
      tipo: "fondo" as const,
      id: r.id,
      folio: r.folio,
      fecha_emision: r.fecha_emision,
      obra_id: r.obra_id,
      obra_nombre: r.obra?.nombre ?? null,
      beneficiario_id: r.beneficiario_id,
      beneficiario_nombre: r.beneficiario_nombre,
      concepto: r.concepto,
      monto_total: Number(r.monto_total),
      monto_pagado: Number(r.monto_pagado),
      saldo: +(Number(r.monto_total) - Number(r.monto_pagado)).toFixed(2),
      estatus: r.estatus,
      origen_tipo: r.origen_tipo,
      origen_id: r.origen_id,
    }));

    // 2) Reembolsos enviados al administrativo (pendientes de reponer)
    const { data: reembRows, error: errR } = await supabase
      .from("caja_chica_reembolsos")
      .select(
        "id, folio, residente_id, obra_id, semana_inicio, semana_fin, monto_aprobado, estatus, enviado_admin_at, created_at",
      )
      .eq("company_id", companyId)
      .eq("estatus", "enviado_admin")
      .order("enviado_admin_at", { ascending: false });
    if (errR) throw new Error(errR.message);

    const rArr = reembRows ?? [];
    const residenteIds = Array.from(
      new Set(rArr.map((r: any) => r.residente_id).filter(Boolean)),
    ) as string[];
    const usersMap = new Map<string, string>();
    if (residenteIds.length) {
      const { data: profs } = await supabase
        .from("profiles")
        .select("id, nombre_completo, email")
        .in("id", residenteIds);
      for (const p of profs ?? []) {
        usersMap.set(p.id, p.nombre_completo || p.email || "—");
      }
    }

    const obraIds = Array.from(
      new Set(rArr.map((r: any) => r.obra_id).filter(Boolean)),
    ) as string[];
    const obrasMap = new Map<string, string>();
    if (obraIds.length) {
      const { data: obrasData } = await supabase
        .from("obras")
        .select("id, nombre")
        .in("id", obraIds);
      for (const o of obrasData ?? []) obrasMap.set(o.id, o.nombre);
    }

    const reembolsos = rArr.map((r: any) => {
      const monto = Number(r.monto_aprobado ?? 0);
      return {
        tipo: "reembolso" as const,
        id: r.id,
        folio: r.folio,
        fecha_emision: r.enviado_admin_at ?? r.created_at,
        obra_id: r.obra_id,
        obra_nombre: obrasMap.get(r.obra_id) ?? null,
        beneficiario_id: r.residente_id,
        beneficiario_nombre: usersMap.get(r.residente_id) ?? "—",
        concepto: `Reembolso semana ${r.semana_inicio}–${r.semana_fin}`,
        monto_total: monto,
        monto_pagado: 0,
        saldo: monto,
        estatus: r.estatus,
        origen_tipo: "caja_chica_reembolso",
        origen_id: r.id,
        semana_inicio: r.semana_inicio,
        semana_fin: r.semana_fin,
        monto_aprobado: monto,
      };
    });

    return [...fondos, ...reembolsos].sort((a, b) =>
      String(b.fecha_emision ?? "").localeCompare(String(a.fecha_emision ?? "")),
    );
  });
