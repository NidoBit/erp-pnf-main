import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { complementoSchema, facturasCubren, facturasSchema } from "@/lib/facturas-pago";
import { requirePermission } from "@/lib/permisos/require";
import { createServerFn } from "@/lib/server-fn";

// Desde que la orden está autorizada, su proveedor ya fue elegido y puede facturar.
const OC_FACTURABLE = ["autorizada", "enviada", "recibida_parcial", "recibida", "pagada"];

/** Empresa de la persona; solo Dirección y Administración manejan facturas. */
async function getEmpresa(supabase: SupabaseClient, userId: string) {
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
    .eq("company_id", profile.company_id)
    .in("role", ["director", "administrativo"]);
  if (!roles?.length) throw new Error("No tienes permisos para manejar facturas");
  return profile.company_id as string;
}

async function getServidor() {
  const [{ supabaseAdmin }, facturas] = await Promise.all([
    import("@/integrations/supabase/client.server"),
    import("@/lib/facturas-pago.server"),
  ]);
  return { admin: supabaseAdmin, ...facturas };
}

/** Facturas de una orden de compra con sus conceptos y complementos. */
export const listFacturasOC = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ ocId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const companyId = await getEmpresa(supabase, userId);
    await requirePermission(supabase, userId, "cxp.ver", {
      table: "ordenes_compra",
      id: data.ocId,
    });
    const { admin, conComplementos, estadoFacturas, itemsOrden } = await getServidor();

    const [estado, items, { data: oc, error: ocErr }, { data: filas, error }] = await Promise.all([
      estadoFacturas(admin, companyId, { tipo: "oc", id: data.ocId }),
      itemsOrden(admin, data.ocId),
      admin
        .from("ordenes_compra")
        .select("total, iva, proveedor:terceros(rfc)")
        .eq("id", data.ocId)
        .eq("company_id", companyId)
        .single(),
      admin
        .from("pago_facturas")
        .select(
          "id, pago_id, uuid_fiscal, serie_folio, rfc_emisor, nombre_emisor, subtotal, total, moneda, metodo_pago, pdf_path, pdf_nombre, xml_path, xml_nombre, pago:pagos(cancelado_at), conceptos:factura_conceptos(id, orden, descripcion, cantidad, unidad, valor_unitario, importe, insumo_id)",
        )
        .eq("oc_id", data.ocId)
        .eq("company_id", companyId)
        .order("created_at", { ascending: true }),
    ]);
    if (ocErr) throw new Error(ocErr.message);
    if (error) throw new Error(error.message);

    // La misma factura puede acompañar a varios pagos parciales: se muestra una vez.
    const unicas = [...new Map(filas.map((f) => [f.uuid_fiscal, f])).values()];
    const facturas = (await conComplementos(admin, companyId, unicas)).map(({ pago, ...f }) => ({
      ...f,
      conceptos: f.conceptos.sort((a, b) => a.orden - b.orden),
      /** Se puede quitar si no llegó con un pago vigente. */
      removible: !f.pago_id || !!pago?.cancelado_at,
    }));
    return {
      requiere: estado.requiere,
      pagado: estado.pagado,
      /** Antes de IVA, como el subtotal de las facturas. */
      subtotalOC: +(Number(oc.total) - Number(oc.iva)).toFixed(2),
      rfcProveedor: oc.proveedor?.rfc?.trim().toUpperCase() || null,
      items,
      facturas,
    };
  });

/** Registra una o varias facturas de la orden, sin esperar a pagarla. */
export const agregarFacturasOC = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ ocId: z.string().uuid(), facturas: facturasSchema.min(1) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const companyId = await getEmpresa(supabase, userId);
    await requirePermission(supabase, userId, "cxp.registrar_pago", {
      table: "ordenes_compra",
      id: data.ocId,
    });
    const { admin, completarPagosCubiertos, guardarFacturas, validarFacturas } =
      await getServidor();

    const { data: oc, error } = await admin
      .from("ordenes_compra")
      .select("estatus")
      .eq("id", data.ocId)
      .eq("company_id", companyId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!oc) throw new Error("OC no encontrada");
    if (!OC_FACTURABLE.includes(oc.estatus)) {
      throw new Error("La orden debe estar autorizada para registrar sus facturas");
    }

    const facturas = await validarFacturas(admin, companyId, userId, data.facturas);
    const { data: previas, error: pErr } = await admin
      .from("pago_facturas")
      .select("uuid_fiscal")
      .eq("oc_id", data.ocId);
    if (pErr) throw new Error(pErr.message);
    const registradas = new Set(previas.map((f) => f.uuid_fiscal));
    const repetida = facturas.find((f) => registradas.has(f.cfdi.uuid));
    if (repetida) throw new Error(`${repetida.xmlNombre}: esta factura ya está en la orden`);

    const origen = { tipo: "oc" as const, id: data.ocId };
    await guardarFacturas(admin, { companyId, userId, origen, pagoId: null, facturas });
    // La factura ya quedó: un fallo aquí no debe reportarse como error al subirla.
    await completarPagosCubiertos(admin, companyId, origen).catch(console.error);
    return { ok: true };
  });

/** Quita una factura subida por error, si ningún pago depende de ella. */
export const eliminarFacturaOC = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ facturaId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const companyId = await getEmpresa(supabase, userId);
    const { admin, borrarArchivos, conComplementos, estadoFacturas } = await getServidor();
    const { data: factura, error } = await admin
      .from("pago_facturas")
      .select(
        "id, oc_id, pago_id, uuid_fiscal, total, pdf_path, xml_path, pago:pagos(cancelado_at)",
      )
      .eq("id", data.facturaId)
      .eq("company_id", companyId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!factura?.oc_id) throw new Error("Factura no encontrada");
    await requirePermission(supabase, userId, "cxp.registrar_pago", {
      table: "ordenes_compra",
      id: factura.oc_id,
    });
    if (factura.pago_id && !factura.pago?.cancelado_at) {
      throw new Error("Esta factura está ligada a un pago. Cancela primero el pago");
    }
    const [{ complementos }] = await conComplementos(admin, companyId, [factura]);
    if (complementos.length) throw new Error("Quita primero los complementos de esta factura");

    const { data: cubiertos, error: cErr } = await admin
      .from("pagos")
      .select("id")
      .eq("company_id", companyId)
      .eq("origen_tipo", "oc")
      .eq("origen_id", factura.oc_id)
      .eq("factura_estatus", "completa")
      .is("cancelado_at", null)
      .limit(1);
    if (cErr) throw new Error(cErr.message);
    if (cubiertos.length) {
      const estado = await estadoFacturas(admin, companyId, { tipo: "oc", id: factura.oc_id });
      if (!facturasCubren(estado.facturado - Number(factura.total), estado.pagado)) {
        throw new Error("Esta factura ampara pagos ya registrados. Sube antes la que la sustituye");
      }
    }

    const { error: dErr } = await admin.from("pago_facturas").delete().eq("id", factura.id);
    if (dErr) throw new Error(dErr.message);
    await borrarArchivos(admin, [factura.pdf_path, factura.xml_path]);
    return { ok: true };
  });

/** Indica qué insumo de la orden cobra un concepto; null = otro cargo (flete, etc.). */
export const asignarConceptoFactura = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ conceptoId: z.string().uuid(), insumoId: z.string().uuid().nullable() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const companyId = await getEmpresa(supabase, userId);
    const { admin, itemsOrden } = await getServidor();
    const { data: concepto, error } = await admin
      .from("factura_conceptos")
      .select("id, factura:pago_facturas(oc_id)")
      .eq("id", data.conceptoId)
      .eq("company_id", companyId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    const ocId = concepto?.factura?.oc_id;
    if (!ocId) throw new Error("Concepto no encontrado");
    await requirePermission(supabase, userId, "cxp.registrar_pago", {
      table: "ordenes_compra",
      id: ocId,
    });
    if (data.insumoId) {
      const items = await itemsOrden(admin, ocId);
      if (!items.some((i) => i.insumoId === data.insumoId)) {
        throw new Error("Ese insumo no está en la orden de compra");
      }
    }
    const { error: uErr } = await admin
      .from("factura_conceptos")
      .update({ insumo_id: data.insumoId })
      .eq("id", data.conceptoId);
    if (uErr) throw new Error(uErr.message);
    return { ok: true };
  });

/** Registra un complemento de pago; se liga solo a las facturas que menciona su XML. */
export const agregarComplementoPago = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => complementoSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const companyId = await getEmpresa(supabase, userId);
    await requirePermission(supabase, userId, "cxp.registrar_pago");
    const { admin, guardarComplemento } = await getServidor();
    return guardarComplemento(admin, companyId, userId, data);
  });

export const eliminarComplementoPago = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ complementoId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const companyId = await getEmpresa(supabase, userId);
    await requirePermission(supabase, userId, "cxp.registrar_pago");
    const { admin, borrarArchivos } = await getServidor();
    const { data: complemento, error } = await admin
      .from("factura_complementos")
      .delete()
      .eq("id", data.complementoId)
      .eq("company_id", companyId)
      .select("pdf_path, xml_path")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!complemento) throw new Error("Complemento no encontrado");
    await borrarArchivos(admin, [complemento.pdf_path, complemento.xml_path]);
    return { ok: true };
  });
