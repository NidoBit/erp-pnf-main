import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ supabase: null as any }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({
  requireSupabaseAuth: { run: async () => ({ supabase: state.supabase, userId: "director" }) },
}));
vi.mock("@/lib/permisos/require", () => ({ requirePermission: async () => {} }));
vi.mock("@/lib/api/_oc-notify.server", () => ({
  notifySupervisoresOC: async () => {},
  notifyResidenteOC: async () => {},
}));

import {
  autorizarPresupuestoDestajo,
  getVigenteDestajo,
  guardarRenglonesOCDestajo,
} from "@/lib/api/destajos.functions";
import {
  autorizarPresupuestoSubcontrato,
  getVigenteSubcontrato,
  guardarRenglonesOCSubcontrato,
} from "@/lib/api/subcontratos.functions";

const ordenId = "11111111-1111-4111-8111-111111111111";
const contratoId = "22222222-2222-4222-8222-222222222222";

const modulos = [
  {
    nombre: "subcontrato",
    guardar: (renglones: any[]) =>
      guardarRenglonesOCSubcontrato({ data: { presupuestoSubcontratoId: ordenId, renglones } }),
    autorizar: () => autorizarPresupuestoSubcontrato({ data: { presupuestoId: ordenId } }),
    vigente: () => getVigenteSubcontrato({ data: { subcontratoId: contratoId } }),
  },
  {
    nombre: "destajo",
    guardar: (renglones: any[]) =>
      guardarRenglonesOCDestajo({ data: { presupuestoDestajoId: ordenId, renglones } }),
    autorizar: () => autorizarPresupuestoDestajo({ data: { presupuestoId: ordenId } }),
    vigente: () => getVigenteDestajo({ data: { destajoId: contratoId } }),
  },
];

describe.each(modulos)("órdenes de cambio de $nombre con conceptos estimados", (m) => {
  const presupuestos = `obra_${m.nombre}_presupuestos`;
  const renglones = `obra_${m.nombre}_renglones`;
  const estimados = `obra_${m.nombre}_estimacion_renglones`;
  const contrato = `${m.nombre}_id`;
  let writes: string[];
  let estatus: string;
  let tipo: string;
  let movimientos: any[];
  let filasEstimadas: any[];

  beforeEach(() => {
    writes = [];
    estatus = "borrador";
    tipo = "adenda";
    movimientos = [];
    // Dos semanas del mismo concepto: 6 + 4 = 10 estimados.
    filasEstimadas = [
      { renglon_clave: "1.1", cantidad_ejecutada: 6 },
      { renglon_clave: "1.1", cantidad_ejecutada: 4 },
    ];
    state.supabase = {
      from(table: string) {
        let operacion = "select";
        const filtros: Record<string, unknown> = {};
        const escribir = (op: string) => () => {
          operacion = op;
          writes.push(`${op}:${table}`);
          return query;
        };
        const query: any = {
          select: () => query,
          eq(columna: string, valor: unknown) {
            filtros[columna] = valor;
            return query;
          },
          in: () => query,
          gt: () => query,
          order: () => query,
          limit: () => query,
          range: () => query,
          insert: escribir("insert"),
          update: escribir("update"),
          delete: escribir("delete"),
          upsert: escribir("upsert"),
          single: async () => ({
            data:
              table === presupuestos
                ? { id: ordenId, [contrato]: contratoId, tipo, estatus, enviado_por: "residente" }
                : { obra_id: "obra" },
            error: null,
          }),
          maybeSingle: async () => ({ data: { company_id: "empresa" }, error: null }),
          then(resolve: any) {
            let data: any[] = [];
            if (operacion === "select") {
              if (table === "user_roles") data = [{ role: "director" }];
              if (table === presupuestos)
                data = [{ id: "base", tipo: "base", numero: 0, estatus: "autorizado" }];
              if (table === renglones)
                data =
                  filtros[`presupuesto_${contrato}`] === "base"
                    ? ["1.1", "1.2"].map((clave) => ({
                        clave,
                        concepto: "Concepto",
                        es_grupo: false,
                        nivel: 2,
                        parent_clave: "1",
                        cantidad: 20,
                        precio_unitario: 100,
                        importe: 2000,
                      }))
                    : movimientos;
              // Solo cuentan las estimaciones de este contrato.
              if (
                table === estimados &&
                filtros[`obra_${m.nombre}_estimaciones.${contrato}`] === contratoId
              )
                data = filasEstimadas;
            }
            return Promise.resolve({ data, error: null }).then(resolve);
          },
        };
        return query;
      },
    };
  });

  const modificacion = (clave: string, cantidad: number) => ({
    clave,
    tipo_movimiento: "modificacion",
    cantidad,
    precio_unitario: 100,
  });

  it("impide guardar una cantidad menor a lo estimado sin alterar el borrador", async () => {
    await expect(m.guardar([modificacion("1.1", 9)])).rejects.toThrow(
      /1\.1.*menor a lo ya estimado \(10\)/,
    );
    expect(writes).toEqual([]);
  });

  it("permite bajar la cantidad hasta exactamente lo estimado", async () => {
    await expect(m.guardar([modificacion("1.1", 10)])).resolves.toMatchObject({ ok: true });
  });

  it("permite reducir y eliminar conceptos sin estimaciones", async () => {
    await expect(m.guardar([modificacion("1.2", 1)])).resolves.toMatchObject({ ok: true });
    await expect(
      m.guardar([{ clave: "1.2", tipo_movimiento: "eliminacion" }]),
    ).resolves.toMatchObject({ ok: true });
  });

  it("impide eliminar un concepto estimado sin alterar el borrador", async () => {
    await expect(m.guardar([{ clave: "1.1", tipo_movimiento: "eliminacion" }])).rejects.toThrow(
      /1\.1.*no se puede eliminar/i,
    );
    expect(writes).toEqual([]);
  });

  it("impide autorizar si se estimó más después de guardar la orden", async () => {
    estatus = "enviado";
    movimientos = [modificacion("1.1", 9)];
    await expect(m.autorizar()).rejects.toThrow(/menor a lo ya estimado/);
    expect(writes).toEqual([]);
  });

  it("autoriza una reducción que respeta lo estimado", async () => {
    estatus = "enviado";
    movimientos = [modificacion("1.1", 10)];
    await expect(m.autorizar()).resolves.toMatchObject({ ok: true });
  });

  it("entrega lo estimado junto con el vigente para compararlo en pantalla", async () => {
    await expect(m.vigente()).resolves.toMatchObject({ acumuladoEstimado: { "1.1": 10 } });
  });
});
