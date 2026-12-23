import { describe, expect, it } from "vitest";
import {
  factorPuestoEnObra,
  importeInsumos,
  importesOrden,
  leerCargos,
  separarCargosAnteriores,
  totalCargos,
} from "../../src/lib/cotizacion-cargos";
import { formatMXN } from "../../src/lib/format";

const items = [
  { insumo_id: "a", cantidad: 5, precio_unitario: 21.5 },
  { insumo_id: "b", cantidad: 3, precio_unitario: 190 },
  { insumo_id: "c", cantidad: 2, precio_unitario: 0 },
];
const flete = [
  { concepto: "Flete: zona norte", monto: 1250.5 },
  { concepto: "Maniobras", monto: 300 },
];

describe("importes de la orden de compra", () => {
  it("suma el IVA a los insumos y a los cargos", () => {
    // 5 × 21.50 + 3 × 190 = 677.50; con flete y maniobras, 2,228.00
    expect(importesOrden(items, [])).toEqual({ subtotal: 677.5, iva: 108.4, total: 785.9 });
    expect(importesOrden(items, flete)).toEqual({ subtotal: 2228, iva: 356.48, total: 2584.48 });
  });

  it("redondea a centavos sin descuadrar el total", () => {
    const importes = importesOrden([{ cantidad: 3, precio_unitario: 33.335 }], []);
    expect(importes).toEqual({ subtotal: 100.01, iva: 16, total: 116.01 });
  });
});

describe("cargos adicionales", () => {
  it("descarta entradas incompletas", () => {
    expect(
      leerCargos([{ concepto: " Flete ", monto: "500" }, { concepto: "", monto: 9 }, null, {}]),
    ).toEqual([{ concepto: "Flete", monto: 500 }]);
    expect(leerCargos(null)).toEqual([]);
  });

  it("el costo puesto en obra suma exactamente insumos más cargos", () => {
    const factor = factorPuestoEnObra(items, flete);
    const enObra = items.map((it) => ({ ...it, precio_unitario: it.precio_unitario * factor }));
    expect(importeInsumos(enObra)).toBeCloseTo(importeInsumos(items) + totalCargos(flete), 6);
    expect(factorPuestoEnObra([], flete)).toBe(1);
  });

  it("recupera el precio cotizado de una respuesta con cargos prorrateados", () => {
    const factor = factorPuestoEnObra(items, flete);
    const lineas = flete.map((c) => `${c.concepto}: ${formatMXN(c.monto)}`).join("\n");
    const separada = separarCargosAnteriores({
      folio: "SC-1",
      notas: `Entregar temprano\n\n[Cargos prorrateados]\n${lineas}`,
      cargos: [],
      items: items.map((it) => ({ ...it, precio_unitario: it.precio_unitario * factor })),
    });
    expect(separada.items).toEqual(items);
    expect(separada.cargos).toEqual(flete);
    expect(separada.notas).toBe("Entregar temprano");
    expect(separada.folio).toBe("SC-1");
  });

  it("no toca una respuesta sin cargos anteriores ni una ya separada", () => {
    expect(separarCargosAnteriores({ notas: "Hola", items }).items).toBe(items);
    const nueva = { notas: "[Cargos prorrateados]\nFlete: $10.00", cargos: flete, items };
    expect(separarCargosAnteriores(nueva)).toEqual(nueva);
  });
});
