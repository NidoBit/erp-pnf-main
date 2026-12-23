"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { useServerFn } from "@/lib/server-fn/client";
import { useQuery } from "@tanstack/react-query";
import { getComparativoOC } from "@/lib/api-client/presupuestos.functions";
import type { RenglonComparativoOC, ValoresComparativo } from "@/lib/api/presupuestos.functions";
import { Card } from "@/components/ui/card";
import { TooltipProvider } from "@/components/ui/tooltip";
import { formatMXN } from "@/lib/format";

const formatoCantidad = new Intl.NumberFormat("es-MX", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

// Rojo = eliminado, amarillo = modificado, verde = agregado.
const ESTILO_MOV: Record<
  RenglonComparativoOC["tipo_movimiento"],
  { label: string; fila: string; badge: string; punto: string }
> = {
  eliminacion: {
    label: "Eliminado",
    fila: "bg-red-50 dark:bg-red-950/40",
    badge: "bg-red-100 text-red-800 dark:bg-red-900/60 dark:text-red-200",
    punto: "bg-red-600",
  },
  modificacion: {
    label: "Modificado",
    fila: "bg-amber-50 dark:bg-amber-950/40",
    badge: "bg-amber-100 text-amber-900 dark:bg-amber-900/60 dark:text-amber-100",
    punto: "bg-amber-500",
  },
  adicion: {
    label: "Agregado",
    fila: "bg-emerald-50 dark:bg-emerald-950/40",
    badge: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200",
    punto: "bg-emerald-600",
  },
};

function cantidad(v: number | null | undefined) {
  return v == null ? "—" : formatoCantidad.format(Number(v));
}
function dinero(v: number | null | undefined) {
  return v == null ? "—" : formatMXN(Number(v));
}

/** Celda del lado "después": resalta en negritas el valor que cambió. */
function claseCambio(
  r: RenglonComparativoOC,
  campo: keyof ValoresComparativo,
) {
  if (r.tipo_movimiento !== "modificacion" || !r.antes || !r.despues) return "";
  const antes = Number(r.antes[campo] ?? 0);
  const despues = Number(r.despues[campo] ?? 0);
  return Math.abs(antes - despues) > 1e-9 ? "font-semibold text-amber-900 dark:text-amber-200" : "";
}

export function ComparativoOrdenCambio({ presupuestoId }: { presupuestoId: string }) {
  const fetchComparativo = useServerFn(getComparativoOC);
  const { data, isLoading, error } = useQuery({
    queryKey: ["presupuesto", presupuestoId, "comparativo"],
    queryFn: () => fetchComparativo({ data: { id: presupuestoId } }),
  });
  // Conceptos desplegados (texto completo en varias líneas), por renglón.
  const [expandidos, setExpandidos] = useState<Set<string>>(() => new Set());
  const alternar = (id: string) =>
    setExpandidos((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  if (isLoading) return <p className="text-sm text-muted-foreground">Cargando comparativo…</p>;
  if (error) return <p className="text-sm text-destructive">{(error as Error).message}</p>;
  const renglones = data?.renglones ?? [];
  if (renglones.length === 0)
    return <p className="text-sm text-muted-foreground">Esta orden de cambio no tiene movimientos.</p>;

  const conteo = (t: RenglonComparativoOC["tipo_movimiento"]) =>
    renglones.filter((r) => r.tipo_movimiento === t).length;

  const th = "px-2 py-1.5 font-medium";
  const celda = "px-2 py-1 text-right tabular-nums whitespace-nowrap";

  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <div className="flex shrink-0 flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="Leyenda">
        {(["adicion", "modificacion", "eliminacion"] as const).map((t) => (
          <span key={t} className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className={`size-2.5 rounded-full ${ESTILO_MOV[t].punto}`} />
            {ESTILO_MOV[t].label} ({conteo(t)})
          </span>
        ))}
      </div>
      <TooltipProvider delayDuration={200}>
        <Card className="min-h-0 flex-1 overflow-auto">
          <table className="w-full min-w-[1080px] table-fixed text-xs">
            <colgroup>
              <col className="w-28" />
              <col />
              <col className="w-14" />
              <col className="w-20" />
              <col className="w-24" />
              <col className="w-28" />
              <col className="w-20" />
              <col className="w-24" />
              <col className="w-28" />
              <col className="w-28" />
            </colgroup>
            <thead className="sticky top-0 z-10 bg-muted text-[11px] uppercase tracking-wider text-muted-foreground">
              <tr>
                <th rowSpan={2} className={`${th} text-left`}>Clave</th>
                <th rowSpan={2} className={`${th} text-left`}>Concepto</th>
                <th rowSpan={2} className={`${th} text-left`}>Unidad</th>
                <th colSpan={3} className={`${th} border-l border-border text-center`}>Antes</th>
                <th colSpan={3} className={`${th} border-l border-border text-center`}>Después</th>
                <th rowSpan={2} className={`${th} border-l border-border text-right`}>Δ Importe</th>
              </tr>
              <tr>
                <th className={`${th} border-l border-border text-right`}>Cantidad</th>
                <th className={`${th} text-right`}>PU</th>
                <th className={`${th} text-right`}>Importe</th>
                <th className={`${th} border-l border-border text-right`}>Cantidad</th>
                <th className={`${th} text-right`}>PU</th>
                <th className={`${th} text-right`}>Importe</th>
              </tr>
            </thead>
            <tbody>
              {renglones.map((r) => {
                const estilo = ESTILO_MOV[r.tipo_movimiento];
                const eliminado = r.tipo_movimiento === "eliminacion";
                return (
                  <tr key={`${r.tipo_movimiento}-${r.clave}`} className={`border-t border-border ${estilo.fila}`}>
                    <td className="px-2 py-1 tabular-nums whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate">{r.clave}</span>
                        <span className={`shrink-0 rounded px-1 text-[10px] font-medium leading-4 ${estilo.badge}`}>
                          {estilo.label}
                        </span>
                      </div>
                    </td>
                    <td className="px-2 py-1 max-w-0">
                      {(() => {
                        const id = `${r.tipo_movimiento}-${r.clave}`;
                        const abierto = expandidos.has(id);
                        return (
                          <button
                            type="button"
                            onClick={() => alternar(id)}
                            aria-expanded={abierto}
                            className="flex w-full min-w-0 items-start gap-1 rounded-sm text-left hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <ChevronRight
                              aria-hidden="true"
                              className={`mt-0.5 size-3 shrink-0 text-muted-foreground transition-transform ${abierto ? "rotate-90" : ""}`}
                            />
                            <span
                              className={`min-w-0 ${abierto ? "whitespace-normal break-words" : "truncate"} ${
                                eliminado ? "line-through decoration-red-600/60" : ""
                              }`}
                            >
                              {r.concepto}
                            </span>
                          </button>
                        );
                      })()}
                    </td>
                    <td className="px-2 py-1 text-muted-foreground whitespace-nowrap">{r.unidad ?? "—"}</td>
                    <td className={`${celda} border-l border-border`}>{cantidad(r.antes?.cantidad)}</td>
                    <td className={celda}>{dinero(r.antes?.precio_unitario)}</td>
                    <td className={celda}>{r.antes ? dinero(r.antes.importe) : "—"}</td>
                    <td className={`${celda} border-l border-border ${claseCambio(r, "cantidad")}`}>
                      {cantidad(r.despues?.cantidad)}
                    </td>
                    <td className={`${celda} ${claseCambio(r, "precio_unitario")}`}>
                      {dinero(r.despues?.precio_unitario)}
                    </td>
                    <td className={`${celda} ${claseCambio(r, "importe")}`}>
                      {r.despues ? dinero(r.despues.importe) : "—"}
                    </td>
                    <td
                      className={`${celda} border-l border-border font-medium ${
                        r.delta < 0 ? "text-red-700 dark:text-red-300" : r.delta > 0 ? "text-emerald-700 dark:text-emerald-300" : ""
                      }`}
                    >
                      {formatMXN(r.delta)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="sticky bottom-0 bg-muted text-xs font-semibold">
              <tr className="border-t border-border">
                <td colSpan={5} className="px-2 py-1.5 text-right">Totales</td>
                <td className={`${celda} py-1.5`}>{formatMXN(data!.totalAntes)}</td>
                <td colSpan={2} className="border-l border-border" />
                <td className={`${celda} py-1.5`}>{formatMXN(data!.totalDespues)}</td>
                <td
                  className={`${celda} border-l border-border py-1.5 ${
                    data!.totalDelta < 0 ? "text-red-700 dark:text-red-300" : data!.totalDelta > 0 ? "text-emerald-700 dark:text-emerald-300" : ""
                  }`}
                >
                  {formatMXN(data!.totalDelta)}
                </td>
              </tr>
            </tfoot>
          </table>
        </Card>
      </TooltipProvider>
    </div>
  );
}
