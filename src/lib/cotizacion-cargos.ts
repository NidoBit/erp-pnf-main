import { IVA_RATE } from "@/lib/caja-chica-utils";

/** Cargo que el proveedor cobra aparte de los insumos: flete, maniobras, etc. */
export interface CargoAdicional {
  concepto: string;
  monto: number;
}

interface ItemConPrecio {
  cantidad: number | string;
  precio_unitario?: number | string | null;
}

const MARCADOR_ANTERIOR = "[Cargos prorrateados]";

export function leerCargos(valor: unknown): CargoAdicional[] {
  if (!Array.isArray(valor)) return [];
  return valor
    .map((c) => ({ concepto: String(c?.concepto ?? "").trim(), monto: Number(c?.monto) }))
    .filter((c) => c.concepto && c.monto > 0);
}

export const totalCargos = (cargos: CargoAdicional[]): number =>
  cargos.reduce((s, c) => s + c.monto, 0);

export const importeInsumos = (items: ItemConPrecio[]): number =>
  items.reduce((s, it) => s + Number(it.cantidad) * Number(it.precio_unitario ?? 0), 0);

const centavos = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Importe de una orden de compra: insumos más cargos, su IVA y el total a pagar. */
export function importesOrden(items: ItemConPrecio[], cargos: CargoAdicional[]) {
  const subtotal = centavos(importeInsumos(items) + totalCargos(cargos));
  const iva = centavos(subtotal * IVA_RATE);
  return { subtotal, iva, total: centavos(subtotal + iva) };
}

/**
 * Factor que convierte un precio unitario en su costo puesto en obra: reparte
 * los cargos entre los insumos en proporción a su importe.
 */
export function factorPuestoEnObra(items: ItemConPrecio[], cargos: CargoAdicional[]): number {
  const importe = importeInsumos(items);
  return importe > 0 ? 1 + totalCargos(cargos) / importe : 1;
}

/**
 * Las respuestas capturadas antes de guardar los cargos aparte los traen
 * sumados a cada precio y anotados en las notas. Como el reparto fue
 * proporcional al importe, se puede deshacer y recuperar el precio cotizado.
 */
export function separarCargosAnteriores<
  I extends ItemConPrecio,
  S extends { notas?: string | null; cargos?: unknown; items?: I[] | null },
>(solicitud: S): S & { cargos: CargoAdicional[] } {
  const cargos = leerCargos(solicitud.cargos);
  const notas = solicitud.notas ?? "";
  const corte = notas.indexOf(MARCADOR_ANTERIOR);
  if (cargos.length > 0 || corte < 0) return { ...solicitud, cargos };

  const anteriores = leerCargos(
    notas
      .slice(corte + MARCADOR_ANTERIOR.length)
      .split("\n")
      .map((linea) => /^(.+): \$\s*([\d,]+(?:\.\d+)?)\s*$/.exec(linea.trim()))
      .map((m) => m && { concepto: m[1], monto: Number(m[2].replace(/,/g, "")) }),
  );
  const items = solicitud.items ?? [];
  const inflado = importeInsumos(items);
  const extra = totalCargos(anteriores);
  if (extra <= 0 || inflado <= extra) return { ...solicitud, cargos };

  const factor = (inflado - extra) / inflado;
  return {
    ...solicitud,
    cargos: anteriores,
    notas: notas.slice(0, corte).trimEnd() || null,
    items: items.map((it) => ({
      ...it,
      precio_unitario:
        it.precio_unitario == null
          ? it.precio_unitario
          : Number((Number(it.precio_unitario) * factor).toFixed(4)),
    })),
  };
}
