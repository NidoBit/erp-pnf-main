import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { leerCfdi, leerComplementoPago, type DatosCfdi } from "@/lib/cfdi";
import {
  bucketFacturasPago,
  cxpRequiereFactura,
  facturasCubren,
  sugerirInsumo,
  totalFacturado,
  type ComplementoFactura,
  type FacturaSubida,
  type OrigenPago,
} from "@/lib/facturas-pago";

type Admin = SupabaseClient<Database>;
type Origen = { tipo: OrigenPago; id: string };
type FacturaValidada = FacturaSubida & { cfdi: DatosCfdi };

async function terceroRequiereFactura(admin: Admin, terceroId: string | null) {
  if (!terceroId) return true;
  const { data, error } = await admin
    .from("terceros")
    .select("requiere_factura")
    .eq("id", terceroId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data?.requiere_factura ?? true;
}

/** Si el pago exige factura y cuánto se ha facturado y pagado de la OC o CxP. */
export async function estadoFacturas(admin: Admin, companyId: string, origen: Origen) {
  let requiere: boolean;
  if (origen.tipo === "oc") {
    const { data: oc, error } = await admin
      .from("ordenes_compra")
      .select("company_id, proveedor_id")
      .eq("id", origen.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!oc || oc.company_id !== companyId) throw new Error("OC no encontrada");
    requiere = await terceroRequiereFactura(admin, oc.proveedor_id);
  } else {
    const { data: cxp, error } = await admin
      .from("cuentas_por_pagar")
      .select("company_id, origen_tipo, beneficiario_tipo, beneficiario_id")
      .eq("id", origen.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!cxp || cxp.company_id !== companyId) throw new Error("Cuenta por pagar no encontrada");
    requiere =
      cxpRequiereFactura(cxp.origen_tipo) &&
      // Un gasto capturado «con factura» siempre la lleva.
      (cxp.origen_tipo === "gasto_obra_factura" ||
        (await terceroRequiereFactura(
          admin,
          cxp.beneficiario_tipo === "tercero" ? cxp.beneficiario_id : null,
        )));
  }

  const { data: pagos, error } = await admin
    .from("pagos")
    .select("id, monto, factura_estatus, facturas:pago_facturas(uuid_fiscal, total)")
    .eq("company_id", companyId)
    .eq("origen_tipo", origen.tipo)
    .eq("origen_id", origen.id)
    .is("cancelado_at", null);
  if (error) throw new Error(error.message);
  let facturas = pagos.flatMap((p) => p.facturas);
  if (origen.tipo === "oc") {
    // En una orden también cuentan las facturas subidas sin pago.
    const { data: deLaOrden, error: fErr } = await admin
      .from("pago_facturas")
      .select("uuid_fiscal, total")
      .eq("oc_id", origen.id);
    if (fErr) throw new Error(fErr.message);
    facturas = deLaOrden;
  }
  return {
    requiere,
    facturas: new Set(facturas.map((f) => f.uuid_fiscal)).size,
    facturado: totalFacturado(facturas),
    pagado: +pagos.reduce((s, p) => s + Number(p.monto), 0).toFixed(2),
  };
}

/** Insumos pedidos en la orden, para ligar con ellos los conceptos facturados. */
export async function itemsOrden(admin: Admin, ocId: string) {
  const { data, error } = await admin
    .from("ordenes_compra")
    .select(
      "paquete:cotizacion_paquetes(items:cotizacion_paquete_insumos(cantidad, precio_unitario, subtotal, insumo:insumos(id, nombre, unidad)))",
    )
    .eq("id", ocId)
    .single();
  if (error) throw new Error(error.message);
  return (data.paquete?.items ?? []).flatMap((it) =>
    it.insumo
      ? [
          {
            insumoId: it.insumo.id,
            nombre: it.insumo.nombre,
            unidad: it.insumo.unidad,
            cantidad: Number(it.cantidad),
            precio: Number(it.precio_unitario),
            importe: Number(it.subtotal),
          },
        ]
      : [],
  );
}

/** Comprueba que la ruta sea de quien sube el archivo y lo descarga. */
async function descargar(
  admin: Admin,
  companyId: string,
  userId: string,
  path: string,
  nombre: string,
) {
  if (!path.startsWith(`${companyId}/${userId}/`))
    throw new Error("La ruta del archivo no es válida");
  const { data, error } = await admin.storage.from(bucketFacturasPago).download(path);
  if (error || !data) throw new Error(`No se encontró el archivo ${nombre}. Vuelve a subirlo`);
  return data;
}

async function exigirPdf(archivo: Blob, nombre: string) {
  if (!(await archivo.slice(0, 1024).text()).includes("%PDF-")) {
    throw new Error(`${nombre} no es un PDF válido`);
  }
}

/** Abre los archivos subidos y comprueba que cada factura sea un PDF con su CFDI. */
export async function validarFacturas(
  admin: Admin,
  companyId: string,
  userId: string,
  facturas: FacturaSubida[],
): Promise<FacturaValidada[]> {
  const validadas = await Promise.all(
    facturas.map(async (f) => {
      const [pdf, xml] = await Promise.all([
        descargar(admin, companyId, userId, f.pdfPath, f.pdfNombre),
        descargar(admin, companyId, userId, f.xmlPath, f.xmlNombre),
      ]);
      await exigirPdf(pdf, f.pdfNombre);
      try {
        return { ...f, cfdi: leerCfdi(await xml.text()) };
      } catch (e) {
        throw new Error(`${f.xmlNombre}: ${(e as Error).message}`);
      }
    }),
  );
  if (new Set(validadas.map((f) => f.cfdi.uuid)).size !== validadas.length) {
    throw new Error("Subiste la misma factura más de una vez");
  }
  return validadas;
}

/**
 * Decide con qué estatus de factura nace el pago. Sin facturas solo se acepta si
 * no se requieren, si las anteriores ya lo cubren o si se marcó como urgente.
 */
export async function prepararFacturas(
  admin: Admin,
  {
    companyId,
    userId,
    origen,
    monto,
    facturas,
    urgente,
  }: {
    companyId: string;
    userId: string;
    origen: Origen;
    monto: number;
    facturas: FacturaSubida[];
    urgente: boolean;
  },
): Promise<{ estatus: "pendiente" | "completa" | null; facturas: FacturaValidada[] }> {
  const estado = await estadoFacturas(admin, companyId, origen);
  if (!estado.requiere) return { estatus: null, facturas: [] };
  if (facturas.length) {
    return {
      estatus: "completa",
      facturas: await validarFacturas(admin, companyId, userId, facturas),
    };
  }
  if (facturasCubren(estado.facturado, estado.pagado + monto)) {
    return { estatus: "completa", facturas: [] };
  }
  if (!urgente) throw new Error("Adjunta la factura (PDF) y su XML para registrar el pago");
  return { estatus: "pendiente", facturas: [] };
}

/**
 * Guarda las facturas con sus conceptos. En una orden de compra, cada concepto
 * se liga al insumo que cobra cuando se puede reconocer.
 */
export async function guardarFacturas(
  admin: Admin,
  {
    companyId,
    userId,
    origen,
    pagoId,
    facturas,
  }: {
    companyId: string;
    userId: string;
    origen: Origen;
    /** null cuando la factura se sube a la orden sin registrar un pago. */
    pagoId: string | null;
    facturas: FacturaValidada[];
  },
) {
  if (!facturas.length) return;
  const items = origen.tipo === "oc" ? await itemsOrden(admin, origen.id) : [];
  const filas = facturas.map((f) => ({
    id: crypto.randomUUID(),
    company_id: companyId,
    pago_id: pagoId,
    oc_id: origen.tipo === "oc" ? origen.id : null,
    uuid_fiscal: f.cfdi.uuid,
    serie_folio: f.cfdi.serieFolio,
    rfc_emisor: f.cfdi.rfcEmisor,
    nombre_emisor: f.cfdi.nombreEmisor,
    subtotal: f.cfdi.subtotal,
    total: f.cfdi.total,
    moneda: f.cfdi.moneda,
    metodo_pago: f.cfdi.metodoPago,
    pdf_path: f.pdfPath,
    pdf_nombre: f.pdfNombre,
    xml_path: f.xmlPath,
    xml_nombre: f.xmlNombre,
    creado_por: userId,
  }));
  const { error } = await admin.from("pago_facturas").insert(filas);
  if (error) throw new Error(error.message);

  const conceptos = facturas.flatMap((f, i) =>
    f.cfdi.conceptos.map((c, orden) => ({
      company_id: companyId,
      factura_id: filas[i].id,
      orden,
      descripcion: c.descripcion,
      cantidad: c.cantidad,
      unidad: c.unidad,
      valor_unitario: c.valorUnitario,
      importe: c.importe,
      insumo_id: sugerirInsumo(c, items),
    })),
  );
  if (!conceptos.length) return;
  const { error: cErr } = await admin.from("factura_conceptos").insert(conceptos);
  if (cErr) {
    await admin
      .from("pago_facturas")
      .delete()
      .in(
        "id",
        filas.map((f) => f.id),
      );
    throw new Error(cErr.message);
  }
}

/**
 * Si las facturas de la OC o CxP ya cubren todo lo pagado, completa también los
 * pagos urgentes anteriores para que dejen de generar recordatorios.
 */
export async function completarPagosCubiertos(admin: Admin, companyId: string, origen: Origen) {
  const estado = await estadoFacturas(admin, companyId, origen);
  if (!facturasCubren(estado.facturado, estado.pagado)) return;
  const { error } = await admin
    .from("pagos")
    .update({ factura_estatus: "completa" })
    .eq("company_id", companyId)
    .eq("origen_tipo", origen.tipo)
    .eq("origen_id", origen.id)
    .eq("factura_estatus", "pendiente");
  if (error) throw new Error(error.message);
}

/** Agrega a cada factura los complementos de pago que la mencionan. */
export async function conComplementos<T extends { uuid_fiscal: string }>(
  admin: Admin,
  companyId: string,
  facturas: T[],
): Promise<(T & { complementos: ComplementoFactura[] })[]> {
  const porFactura = new Map<string, ComplementoFactura[]>();
  const uuids = [...new Set(facturas.map((f) => f.uuid_fiscal))];
  // Por partes: los folios viajan en la dirección de la consulta.
  for (let i = 0; i < uuids.length; i += 100) {
    const { data, error } = await admin
      .from("factura_complemento_documentos")
      .select(
        "factura_uuid, importe_pagado, complemento:factura_complementos!inner(id, serie_folio, uuid_fiscal, fecha_pago, xml_path, xml_nombre, pdf_path, pdf_nombre)",
      )
      .eq("company_id", companyId)
      .in("factura_uuid", uuids.slice(i, i + 100));
    if (error) throw new Error(error.message);
    for (const d of data) {
      const lista = porFactura.get(d.factura_uuid) ?? [];
      porFactura.set(d.factura_uuid, lista);
      const previo = lista.find((c) => c.id === d.complemento.id);
      if (previo) previo.importe += Number(d.importe_pagado);
      else lista.push({ ...d.complemento, importe: Number(d.importe_pagado) });
    }
  }
  return facturas.map((f) => ({
    ...f,
    complementos: (porFactura.get(f.uuid_fiscal) ?? []).sort((a, b) =>
      a.fecha_pago.localeCompare(b.fecha_pago),
    ),
  }));
}

/** Valida el complemento de pago y lo liga a las facturas registradas que menciona. */
export async function guardarComplemento(
  admin: Admin,
  companyId: string,
  userId: string,
  archivos: { xmlPath: string; xmlNombre: string; pdfPath?: string; pdfNombre?: string },
) {
  const { xmlPath, xmlNombre, pdfPath, pdfNombre } = archivos;
  const xml = await descargar(admin, companyId, userId, xmlPath, xmlNombre);
  if (pdfPath && pdfNombre) {
    await exigirPdf(await descargar(admin, companyId, userId, pdfPath, pdfNombre), pdfNombre);
  }
  const datos = leerComplementoPago(await xml.text());

  const { data: facturas, error } = await admin
    .from("pago_facturas")
    .select("uuid_fiscal")
    .eq("company_id", companyId)
    .eq("rfc_emisor", datos.rfcEmisor)
    .in(
      "uuid_fiscal",
      datos.documentos.map((d) => d.facturaUuid),
    );
  if (error) throw new Error(error.message);
  if (!facturas.length) {
    throw new Error(
      "El complemento no corresponde a ninguna factura registrada de ese proveedor. Sube primero la factura",
    );
  }

  const { data: complemento, error: cErr } = await admin
    .from("factura_complementos")
    .insert({
      company_id: companyId,
      uuid_fiscal: datos.uuid,
      serie_folio: datos.serieFolio,
      rfc_emisor: datos.rfcEmisor,
      nombre_emisor: datos.nombreEmisor,
      fecha_pago: datos.fechaPago,
      xml_path: xmlPath,
      xml_nombre: xmlNombre,
      pdf_path: pdfPath ?? null,
      pdf_nombre: pdfNombre ?? null,
      creado_por: userId,
    })
    .select("id")
    .single();
  if (cErr?.code === "23505") throw new Error("Este complemento de pago ya está registrado");
  if (cErr) throw new Error(cErr.message);

  const { error: dErr } = await admin.from("factura_complemento_documentos").insert(
    datos.documentos.map((d) => ({
      company_id: companyId,
      complemento_id: complemento.id,
      factura_uuid: d.facturaUuid,
      parcialidad: d.parcialidad,
      importe_pagado: d.importePagado,
      saldo_insoluto: d.saldoInsoluto,
    })),
  );
  if (dErr) {
    await admin.from("factura_complementos").delete().eq("id", complemento.id);
    throw new Error(dErr.message);
  }
  return { facturas: new Set(facturas.map((f) => f.uuid_fiscal)).size };
}

/** Borra archivos ya desligados. Si falla solo quedan huérfanos: no se reporta. */
export async function borrarArchivos(admin: Admin, paths: (string | null)[]) {
  const { error } = await admin.storage
    .from(bucketFacturasPago)
    .remove(paths.filter((p) => p !== null));
  if (error) console.error("[facturas] no se pudieron quitar los archivos", error.message);
}
