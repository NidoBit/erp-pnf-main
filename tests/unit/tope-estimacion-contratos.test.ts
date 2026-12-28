import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ supabase: null as any }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({
  requireSupabaseAuth: { run: async () => ({ supabase: state.supabase, userId: "director" }) },
}));
vi.mock("@/lib/permisos/require", () => ({ requirePermission: async () => {} }));

import {
  getOrCreateEstimacionDestajo,
  guardarEstimacionDestajo,
} from "@/lib/api/destajos.functions";
import {
  getOrCreateEstimacionSubcontrato,
  guardarEstimacionSubcontrato,
} from "@/lib/api/subcontratos.functions";

const contratoId = "22222222-2222-4222-8222-222222222222";
const previaId = "33333333-3333-4333-8333-333333333333";
const actualId = "44444444-4444-4444-8444-444444444444";
const semanaInicio = "2026-12-21";

const modulos = [
  {
    nombre: "subcontrato",
    guardar: (data: any) => guardarEstimacionSubcontrato({ data }),
    abrir: () =>
      getOrCreateEstimacionSubcontrato({ data: { subcontratoId: contratoId, semanaInicio } }),
  },
  {
    nombre: "destajo",
    guardar: (data: any) => guardarEstimacionDestajo({ data }),
    abrir: () => getOrCreateEstimacionDestajo({ data: { destajoId: contratoId, semanaInicio } }),
  },
];

/** Base en memoria que aplica los filtros que usan las estimaciones. */
function crearBase(tablas: Record<string, any[]>) {
  const writes: string[] = [];
  const from = (tabla: string) => {
    let filas = tablas[tabla] ?? [];
    const filtrar = (f: (fila: any) => boolean) => {
      filas = filas.filter(f);
      return query;
    };
    const escribir = () => {
      writes.push(tabla);
      return query;
    };
    const query: any = {
      select: () => query,
      order: () => query,
      limit: () => query,
      eq: (c: string, v: unknown) => filtrar((f) => f[c] === v),
      in: (c: string, v: unknown[]) => filtrar((f) => v.includes(f[c])),
      lt: (c: string, v: string) => filtrar((f) => f[c] < v),
      insert: escribir,
      update: escribir,
      delete: escribir,
      single: async () => ({ data: filas[0] ?? null, error: null }),
      maybeSingle: async () => ({ data: filas[0] ?? null, error: null }),
      then: (resolve: any) => Promise.resolve({ data: filas, error: null }).then(resolve),
    };
    return query;
  };
  return { from, writes };
}

describe.each(modulos)("tope al estimar un $nombre", (m) => {
  const contrato = `${m.nombre}_id`;
  let base: ReturnType<typeof crearBase>;

  const preparar = (estatusPrevia: string) => {
    base = crearBase({
      profiles: [{ id: "director", company_id: "empresa" }],
      user_roles: [{ user_id: "director", company_id: "empresa", role: "director" }],
      [`obra_${m.nombre}s`]: [{ id: contratoId, obra_id: "obra", company_id: "empresa" }],
      [`obra_${m.nombre}_presupuestos`]: [
        { id: "base", [contrato]: contratoId, tipo: "base", numero: 0, estatus: "autorizado" },
      ],
      [`obra_${m.nombre}_renglones`]: [
        {
          [`presupuesto_${contrato}`]: "base",
          clave: "1.1",
          concepto: "Concepto",
          nivel: 2,
          parent_clave: "1",
          cantidad: 20,
          precio_unitario: 100,
          importe: 2000,
        },
      ],
      [`obra_${m.nombre}_estimaciones`]: [
        {
          id: previaId,
          [contrato]: contratoId,
          estatus: estatusPrevia,
          semana_inicio: "2026-12-14",
        },
        {
          id: actualId,
          [contrato]: contratoId,
          estatus: "borrador",
          semana_inicio: semanaInicio,
        },
      ],
      [`obra_${m.nombre}_estimacion_renglones`]: [
        { estimacion_id: previaId, renglon_clave: "1.1", cantidad_ejecutada: 15 },
      ],
    });
    state.supabase = base;
  };
  const capturar = (cantidad: number) =>
    m.guardar({
      estimacionId: actualId,
      renglones: [{ renglon_clave: "1.1", cantidad_ejecutada: cantidad }],
    });

  beforeEach(() => preparar("autorizada"));

  it.each(["cerrada", "autorizada", "pagada"])(
    "descuenta lo ya estimado cuando la semana anterior está %s",
    async (estatus) => {
      preparar(estatus);
      await expect(capturar(6)).rejects.toThrow(/1\.1: excede vigente por 1\.00/);
      expect(base.writes).toEqual([]);
      await expect(m.abrir()).resolves.toMatchObject({ acumuladoPrevio: { "1.1": 15 } });
    },
  );

  it("permite estimar exactamente lo que falta", async () => {
    await expect(capturar(5)).resolves.toMatchObject({ ok: true });
  });

  it("no descuenta una estimación rechazada", async () => {
    preparar("rechazada");
    await expect(capturar(20)).resolves.toMatchObject({ ok: true });
  });
});
