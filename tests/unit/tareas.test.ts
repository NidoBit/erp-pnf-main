import { describe, expect, it } from "vitest";
import { vencimientoTarea } from "../../src/lib/tareas";

describe("vencimientos por día de calendario", () => {
  const noche = new Date(2026, 10, 30, 23, 59);
  it.each([
    [null, "Sin fecha"],
    ["2026-11-29", "Vencida"],
    ["2026-11-30", "Vence hoy"],
    ["2026-12-03", "Próxima"],
    ["2026-12-04", "Posterior"],
  ] as const)("%s se clasifica como %s", (fecha, esperado) => {
    expect(vencimientoTarea(fecha, noche)).toBe(esperado);
  });
});
