// Compara los movimientos de una orden de cambio con lo que ya se estimó.

import { validarMovimientosEstimados, type MovimientoCantidad } from "@/lib/presupuesto-utils";

const TABLAS = {
  obra: {
    renglones: "obra_estimacion_renglones",
    estimaciones: "obra_estimaciones",
    columna: "obra_id",
  },
  subcontrato: {
    renglones: "obra_subcontrato_estimacion_renglones",
    estimaciones: "obra_subcontrato_estimaciones",
    columna: "subcontrato_id",
  },
  destajo: {
    renglones: "obra_destajo_estimacion_renglones",
    estimaciones: "obra_destajo_estimaciones",
    columna: "destajo_id",
  },
};

export type OrigenEstimado = keyof typeof TABLAS;

/** Cantidad estimada por concepto en todas las semanas, incluida la actual. */
export async function cargarAcumuladoEstimado(supabase: any, origen: OrigenEstimado, id: string) {
  const { renglones, estimaciones, columna } = TABLAS[origen];
  const acumulado: Record<string, number> = {};
  const pagina = 1000; // Máximo de renglones que entrega Supabase por consulta.
  for (let desde = 0; ; desde += pagina) {
    const { data, error } = await supabase
      .from(renglones)
      .select(`renglon_clave, cantidad_ejecutada, ${estimaciones}!inner(${columna})`)
      .eq(`${estimaciones}.${columna}`, id)
      .gt("cantidad_ejecutada", 0)
      .order("id")
      .range(desde, desde + pagina - 1);
    if (error) throw new Error(error.message);
    for (const r of data ?? []) {
      acumulado[r.renglon_clave] = (acumulado[r.renglon_clave] ?? 0) + Number(r.cantidad_ejecutada);
    }
    if ((data ?? []).length < pagina) return acumulado;
  }
}

/** Lo ya estimado no se puede eliminar ni reducir por debajo de lo estimado. */
export async function validarContraEstimado(
  supabase: any,
  origen: OrigenEstimado,
  id: string,
  movimientos: MovimientoCantidad[],
) {
  if (!movimientos.some((m) => m.tipo_movimiento !== "adicion")) return;
  const acumulado = await cargarAcumuladoEstimado(supabase, origen, id);
  const errores = validarMovimientosEstimados(movimientos, acumulado);
  if (errores.length > 0) {
    throw new Error(
      errores
        .slice(0, 3)
        .map((e) => `${e.clave}: ${e.errores.join(", ")}`)
        .join(" | "),
    );
  }
}
