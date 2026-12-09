import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ supabase: null as any }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({
  requireSupabaseAuth: { run: async () => ({ supabase: state.supabase, userId: "director" }) },
}));
vi.mock("@/lib/permisos/require", () => ({ requirePermission: async () => {} }));

import { autorizarPresupuesto, guardarRenglonesOC } from "@/lib/api/presupuestos.functions";

const presupuestoId = "11111111-1111-4111-8111-111111111111";
const obraId = "22222222-2222-4222-8222-222222222222";

describe("órdenes de cambio con conceptos estimados", () => {
  let writes: string[];
  let estimado: boolean;
  let autorizando: boolean;
  beforeEach(() => {
    writes = [];
    estimado = true;
    autorizando = false;
    state.supabase = {
      from(table: string) {
        let selection = "";
        let operation = "select";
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
              selection === "clave"
            )
              data = [{ clave: "1.1" }];
            else if (operation === "select" && table === "obra_presupuesto_renglones")
              data = [
                { clave: "1", concepto: "Partida", es_grupo: true, nivel: 1, importe: 100 },
                {
                  clave: "1.1",
                  concepto: "Concepto",
                  es_grupo: false,
                  nivel: 2,
                  parent_clave: "1",
                  cantidad: 1,
                  precio_unitario: 100,
                  importe: 100,
                },
              ];
            if (table === "obra_estimaciones") data = [{ id: "estimacion" }];
            if (table === "obra_estimacion_renglones")
              data = estimado ? [{ renglon_clave: "1.1", cantidad_ejecutada: 1 }] : [];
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
});
