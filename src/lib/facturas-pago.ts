import { z } from "zod";

export const bucketFacturasPago = "pagos-facturas";
export const maxArchivoFactura = 10 * 1024 * 1024;

export type OrigenPago = "oc" | "cxp";

/** Archivos de una factura ya subidos a Storage. */
export type FacturaSubida = {
  pdfPath: string;
  pdfNombre: string;
  xmlPath: string;
  xmlNombre: string;
};

const ruta = (extension: "pdf" | "xml") =>
  z.string().regex(new RegExp(`^[0-9a-f-]+/[0-9a-f-]+/[0-9a-f-]+\\.${extension}$`));
const nombre = z.string().trim().min(1).max(255);

export const facturasSchema = z
  .array(
    z.object({ pdfPath: ruta("pdf"), pdfNombre: nombre, xmlPath: ruta("xml"), xmlNombre: nombre }),
  )
  .max(20);

export const complementoSchema = z.object({
  xmlPath: ruta("xml"),
  xmlNombre: nombre,
  pdfPath: ruta("pdf").optional(),
  pdfNombre: nombre.optional(),
});

// Cuentas por pagar que se liquidan contra factura. Destajos, nómina, caja chica
// y gastos con nota no tienen CFDI de un proveedor.
const ORIGENES_CXP_CON_FACTURA = ["subcontrato_estimacion", "renta_periodo", "gasto_obra_factura"];

export function cxpRequiereFactura(origenTipo: string) {
  return ORIGENES_CXP_CON_FACTURA.includes(origenTipo);
}

/** Total facturado, contando una sola vez cada folio fiscal. */
export function totalFacturado(facturas: { uuid_fiscal: string; total: number | string }[]) {
  const porUuid = new Map(facturas.map((f) => [f.uuid_fiscal, Number(f.total)]));
  return +[...porUuid.values()].reduce((s, t) => s + t, 0).toFixed(2);
}

/** Las facturas ya subidas alcanzan para lo pagado (con un peso de tolerancia). */
export function facturasCubren(facturado: number, pagado: number) {
  return facturado > 0 && facturado + 1 >= pagado;
}

/** Lo facturado de una orden contra su importe; ambos antes de IVA. */
export function estadoFacturacion(facturado: number, importeOC: number) {
  if (facturado <= 0) return "sin_factura" as const;
  return facturado + 1 >= importeOC ? ("completa" as const) : ("parcial" as const);
}

/** Importe facturado de cada insumo de la orden, sumando todas sus facturas. */
export function facturadoPorInsumo(
  conceptos: { insumo_id: string | null; importe: number | string }[],
) {
  const total = new Map<string, number>();
  for (const c of conceptos) {
    if (c.insumo_id) total.set(c.insumo_id, (total.get(c.insumo_id) ?? 0) + Number(c.importe));
  }
  return total;
}

export type ComplementoFactura = {
  id: string;
  serie_folio: string | null;
  uuid_fiscal: string;
  fecha_pago: string;
  /** Lo que este complemento pagó de la factura. */
  importe: number;
  xml_path: string;
  xml_nombre: string;
  pdf_path: string | null;
  pdf_nombre: string | null;
};

export type EstadoComplemento = "no_requiere" | "falta" | "parcial" | "completo";

/**
 * Una factura PPD necesita complementos por todo su total. En PUE no se exige,
 * pero si el proveedor mandó uno también se muestra.
 */
export function estadoComplemento(
  factura: { metodo_pago: string | null; total: number | string },
  complementos: { importe: number }[],
): EstadoComplemento {
  const cubierto = complementos.reduce((s, c) => s + c.importe, 0);
  if (cubierto > 0) return cubierto + 1 >= Number(factura.total) ? "completo" : "parcial";
  return factura.metodo_pago === "PPD" ? "falta" : "no_requiere";
}

type ItemOrden = {
  insumoId: string;
  nombre: string;
  cantidad: number;
  precio: number;
};

const palabras = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

/**
 * Insumo de la orden que cobra un concepto del XML. El proveedor lo describe con
 * sus palabras, así que solo se propone cuando hay una coincidencia y es única;
 * si no, la persona lo elige.
 */
export function sugerirInsumo(
  concepto: { descripcion: string; cantidad: number; valorUnitario: number },
  items: ItemOrden[],
): string | null {
  const descripcion = palabras(concepto.descripcion);
  const unico = (cumple: (item: ItemOrden) => boolean) => {
    const encontrados = items.filter(cumple);
    return encontrados.length === 1 ? encontrados[0].insumoId : null;
  };
  return (
    unico((i) => palabras(i.nombre).join(" ") === descripcion.join(" ")) ??
    unico((i) => {
      const nombre = palabras(i.nombre);
      return nombre.length > 0 && nombre.every((p) => descripcion.includes(p));
    }) ??
    unico(
      (i) =>
        Math.abs(i.cantidad - concepto.cantidad) < 0.001 &&
        Math.abs(i.precio - concepto.valorUnitario) < 0.01,
    )
  );
}
