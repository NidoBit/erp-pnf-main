/**
 * Fechas de calendario ("2026-12-21", columnas `date` de Postgres).
 *
 * `new Date("2026-12-21")` se interpreta como medianoche UTC, que en México
 * todavía es el día 20: la pantalla mostraba un día menos del capturado. Aquí
 * se construyen a medianoche local. Los timestamps completos pasan sin cambio.
 */
export function fechaCivil(valor: string): Date {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
  if (!partes) return new Date(valor);
  return new Date(Number(partes[1]), Number(partes[2]) - 1, Number(partes[3]));
}

export function formatFechaCivil(valor: string | null | undefined): string {
  if (!valor) return "—";
  const fecha = fechaCivil(valor);
  if (isNaN(fecha.getTime())) return valor;
  return fecha.toLocaleDateString("es-MX", { year: "numeric", month: "short", day: "numeric" });
}

/** Días de calendario transcurridos desde la fecha: 1 = venció ayer, 0 = hoy, -1 = mañana. */
export function diasDesde(valor: string, hoy: Date = new Date()): number {
  const fecha = fechaCivil(valor);
  // Se compara en UTC para que un cambio de horario no altere la cuenta de días.
  const dia = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((dia(hoy) - dia(fecha)) / 86_400_000);
}
