import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ supabase: null as any }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({
  requireSupabaseAuth: { run: async () => ({ supabase: state.supabase, userId: "director" }) },
}));
vi.mock("@/lib/permisos/require", () => ({ requirePermission: async () => {} }));

import {
  autorizarPresupuesto,
  getVigente,
  guardarRenglonesOC,
} from "@/lib/api/presupuestos.functions";

const presupuestoId = "11111111-1111-4111-8111-111111111111";
const obraId = "22222222-2222-4222-8222-222222222222";

describe("órdenes de cambio con conceptos estimados", () => {
  let writes: string[];
  let estimado: boolean;
  let autorizando: boolean;
  let movimientosGuardados: any[];
  let renglonesEstimados: { renglon_clave: string; cantidad_ejecutada: number }[];
  beforeEach(() => {
    writes = [];
    estimado = true;
    autorizando = false;
    movimientosGuardados = [{ clave: "1.1", tipo_movimiento: "eliminacion", cantidad: null }];
    // Dos semanas del mismo concepto: 6 + 4 = 10 estimados.
    renglonesEstimados = [
      { renglon_clave: "1.1", cantidad_ejecutada: 6 },
      { renglon_clave: "1.1", cantidad_ejecutada: 4 },
    ];
    state.supabase = {
      from(table: string) {
        let selection = "";
        let operation = "select";
        let rango: [number, number] | null = null;
        const query: any = {
          select(value: string) {
            selection = value;
            return query;
          },
          eq() {
            return query;
          },
          in() {
            return query;
          },
          gt() {
            return query;
          },
          limit() {
            return query;
          },
          order() {
            return query;
          },
          range(desde: number, hasta: number) {
            rango = [desde, hasta];
            return query;
          },
          delete() {
            operation = "delete";
            writes.push(table);
            return query;
          },
          insert() {
            operation = "insert";
            writes.push(table);
            return query;
          },
          update() {
            operation = "update";
            writes.push(table);
            return query;
          },
          single() {
            return Promise.resolve({
              data: {
                id: presupuestoId,
                obra_id: obraId,
                tipo: "adenda",
                estatus: autorizando ? "solicitada" : "borrador",
              },
              error: null,
            });
          },
          maybeSingle() {
            return Promise.resolve({ data: { company_id: "empresa" }, error: null });
          },
          then(resolve: any) {
            let data: any = [];
            if (operation === "select" && table === "obra_presupuestos")
              data = [{ id: "base", tipo: "base", estatus: "autorizado" }];
            if (
              operation === "select" &&
              table === "obra_presupuesto_renglones" &&
              selection === "clave, tipo_movimiento, cantidad"
            )
              data = movimientosGuardados;
            else if (operation === "select" && table === "obra_presupuesto_renglones")
              data = [
                { clave: "1", concepto: "Partida", es_grupo: true, nivel: 1, importe: 2000 },
                {
                  clave: "1.1",
                  concepto: "Concepto",
                  es_grupo: false,
                  nivel: 2,
                  parent_clave: "1",
                  cantidad: 20,
                  precio_unitario: 100,
                  importe: 2000,
                },
              ];
            if (table === "obra_estimaciones") data = [{ id: "estimacion" }];
            if (table === "obra_estimacion_renglones") {
              data = estimado ? renglonesEstimados : [];
              // Igual que Supabase: nunca entrega más de 1000 renglones por consulta.
              data = rango ? data.slice(rango[0], rango[1] + 1) : data.slice(0, 1000);
            }
            return Promise.resolve({ data, count: 1, error: null }).then(resolve);
          },
        };
        return query;
      },
    };
  });

  it("impide al director guardar la eliminación de un concepto estimado sin alterar el borrador", async () => {
    await expect(
      guardarRenglonesOC({
        data: { presupuestoId, renglones: [{ clave: "1.1", tipo_movimiento: "eliminacion" }] },
      }),
    ).rejects.toThrow(/estimaci/i);
    expect(writes).toEqual([]);
  });

  it("permite eliminar un concepto sin estimaciones", async () => {
    estimado = false;
    await expect(
      guardarRenglonesOC({
        data: { presupuestoId, renglones: [{ clave: "1.1", tipo_movimiento: "eliminacion" }] },
      }),
    ).resolves.toMatchObject({ ok: true });
  });

  it("impide autorizar una eliminación si el concepto se estimó después de guardar la orden", async () => {
    autorizando = true;
    await expect(autorizarPresupuesto({ data: { id: presupuestoId } })).rejects.toThrow(
      /estimaci/i,
    );
    expect(writes).toEqual([]);
  });

  const modificar = (cantidad: number | null) =>
    guardarRenglonesOC({
      data: {
        presupuestoId,
        renglones: [
          { clave: "1.1", tipo_movimiento: "modificacion", cantidad, precio_unitario: 100 },
        ],
      },
    });

  it("impide guardar una cantidad menor a la suma ya estimada sin alterar el borrador", async () => {
    await expect(modificar(9)).rejects.toThrow(/1\.1.*menor a lo ya estimado \(10\)/i);
    expect(writes).toEqual([]);
  });

  it("impide dejar vacía la cantidad de un concepto estimado", async () => {
    await expect(modificar(null)).rejects.toThrow(/menor a lo ya estimado/i);
  });

  it("permite bajar la cantidad hasta exactamente lo estimado", async () => {
    await expect(modificar(10)).resolves.toMatchObject({ ok: true });
  });

  it("permite bajar la cantidad de un concepto sin estimaciones", async () => {
    estimado = false;
    await expect(modificar(1)).resolves.toMatchObject({ ok: true });
  });

  it("suma todas las estimaciones aunque pasen de 1000 renglones", async () => {
    renglonesEstimados = [
      ...Array.from({ length: 1000 }, (_, i) => ({
        renglon_clave: `9.${i}`,
        cantidad_ejecutada: 1,
      })),
      { renglon_clave: "1.1", cantidad_ejecutada: 10 },
    ];
    await expect(modificar(9)).rejects.toThrow(/menor a lo ya estimado/i);
  });

  it("impide autorizar una cantidad que quedó por debajo de lo estimado después de guardar", async () => {
    autorizando = true;
    movimientosGuardados = [{ clave: "1.1", tipo_movimiento: "modificacion", cantidad: 9 }];
    await expect(autorizarPresupuesto({ data: { id: presupuestoId } })).rejects.toThrow(
      /menor a lo ya estimado/i,
    );
    expect(writes).toEqual([]);
  });

  it("autoriza una reducción que respeta lo estimado", async () => {
    autorizando = true;
    movimientosGuardados = [{ clave: "1.1", tipo_movimiento: "modificacion", cantidad: 10 }];
    await expect(autorizarPresupuesto({ data: { id: presupuestoId } })).resolves.toMatchObject({
      ok: true,
    });
  });

  it("entrega lo estimado de todas las semanas para compararlo en pantalla", async () => {
    const r: any = await getVigente({
      data: { obraId, incluirAcumuladoEstimado: true },
    });
    expect(r.acumuladoEstimado).toEqual({ "1.1": 10 });
  });
});
