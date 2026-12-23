"use client";

import { useServerFn } from "@/lib/server-fn/client";
import { useQuery } from "@tanstack/react-query";
import { getPresupuesto } from "@/lib/api-client/presupuestos.functions";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { formatCantidad, formatMXN } from "@/lib/format";
import { anchoColumnaClave, claseFilaPresupuesto } from "@/lib/presupuesto-utils";
import { ComparativoOrdenCambio } from "./ComparativoOrdenCambio";

type Renglon = {
  id: string;
  clave: string;
  nivel: number;
  parent_clave: string | null;
  concepto: string;
  unidad: string | null;
  cantidad: number | null;
  precio_unitario: number | null;
  importe: number;
  importe_delta?: number | null;
  tipo_movimiento?: "renglon" | "modificacion" | "adicion" | "eliminacion" | null;
  es_grupo: boolean;
};

const MOV_LABEL: Record<
  string,
  { label: string; variant: "default" | "secondary" | "destructive" }
> = {
  modificacion: { label: "Modif.", variant: "secondary" },
  adicion: { label: "Adición", variant: "default" },
  eliminacion: { label: "Elim.", variant: "destructive" },
};

export function VerPresupuestoSheet({
  presupuestoId,
  onClose,
}: {
  presupuestoId: string;
  onClose: () => void;
}) {
  const fetchOne = useServerFn(getPresupuesto);
  const { data, isLoading } = useQuery({
    queryKey: ["presupuesto", presupuestoId],
    queryFn: () => fetchOne({ data: { id: presupuestoId } }),
  });

  const presupuesto = data?.presupuesto;
  const renglones = (data?.renglones ?? []) as Renglon[];
  // Si hay movimientos de OC, la clave lleva al lado su badge (~4rem con el espacio).
  const anchoClave = anchoColumnaClave(renglones, {
    sangriaRem: 1,
    extraRem: renglones.some((r) => r.tipo_movimiento && MOV_LABEL[r.tipo_movimiento])
      ? 5
      : 1,
  });
  const esOC = presupuesto?.tipo === "adenda";

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex !h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-6xl flex-col gap-2 !overflow-hidden">
        <DialogHeader className="shrink-0">
          <DialogTitle className="flex items-center gap-2 flex-wrap pr-10">
            {presupuesto?.nombre ?? "Presupuesto"}
            {presupuesto &&
              (() => {
                const e = presupuesto.estatus as
                  "borrador" | "solicitada" | "autorizado" | "rechazada";
                const label =
                  e === "autorizado"
                    ? "Autorizado"
                    : e === "solicitada"
                      ? "Solicitada"
                      : e === "rechazada"
                        ? "Rechazada"
                        : "Borrador";
                const variant =
                  e === "autorizado"
                    ? "default"
                    : e === "rechazada"
                      ? "destructive"
                      : e === "solicitada"
                        ? "outline"
                        : "secondary";
                return <Badge variant={variant as any}>{label}</Badge>;
              })()}
          </DialogTitle>
        </DialogHeader>
        {presupuesto && (esOC ? (
          <div className="shrink-0 pr-10 text-right">
            <span className="text-base font-semibold sm:ml-auto">
              Δ {formatMXN(presupuesto.monto_total)}
            </span>
          </div>
        ) : (
          <div className="flex shrink-0 flex-wrap justify-end gap-x-4 gap-y-2 pr-10 text-right">
            <div className="min-w-max">
              <p className="text-xs text-muted-foreground">Subtotal</p>
              <p className="text-sm font-medium tabular-nums">
                {formatMXN(presupuesto.monto_total)}
              </p>
            </div>
            <div className="min-w-max">
              <p className="text-xs text-muted-foreground">IVA (16%)</p>
              <p className="text-sm font-medium tabular-nums">
                {formatMXN(Number(presupuesto.monto_total) * 0.16)}
              </p>
            </div>
            <div className="min-w-max">
              <p className="text-xs text-muted-foreground">Total</p>
              <p className="text-sm font-semibold tabular-nums">
                {formatMXN(Number(presupuesto.monto_total) * 1.16)}
              </p>
            </div>
          </div>
        ))}

        <div className="min-h-0 flex-1">
          {esOC ? (
            <ComparativoOrdenCambio presupuestoId={presupuestoId} />
          ) : isLoading ? (
            <p className="text-sm text-muted-foreground">Cargando…</p>
          ) : renglones.length === 0 ? (
            <p className="text-sm text-muted-foreground">Sin renglones.</p>
          ) : (
            <TooltipProvider delayDuration={200}>
              <Card className="h-full overflow-auto">
                <table className="w-full min-w-[640px] text-xs table-fixed">
                  <colgroup>
                    <col style={{ width: anchoClave }} />
                    <col />
                    <col className="w-16" />
                    <col className="w-20" />
                    <col className="w-24" />
                    <col className="w-28" />
                  </colgroup>
                  <thead className="bg-muted/50 text-[11px] uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th className="text-left px-2 py-1.5">Clave</th>
                      <th className="text-left px-2 py-1.5">Concepto</th>
                      <th className="text-left px-2 py-1.5">Unidad</th>
                      <th className="text-right px-2 py-1.5">Cantidad</th>
                      <th className="text-right px-2 py-1.5">PU</th>
                      <th className="text-right px-2 py-1.5">{esOC ? "Δ Importe" : "Importe"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {renglones.map((r) => {
                      const mov = r.tipo_movimiento && MOV_LABEL[r.tipo_movimiento];
                      const valor = esOC ? Number(r.importe_delta ?? 0) : Number(r.importe);
                      return (
                        <tr
                          key={r.id}
                          className={`border-t border-border ${claseFilaPresupuesto(r.nivel, r.es_grupo)}`}
                        >
                          <td
                            className="px-2 py-1 tabular-nums whitespace-nowrap overflow-hidden text-ellipsis"
                            style={{ paddingLeft: `${0.5 + (r.nivel - 1) * 1}rem` }}
                          >
                            <div className="flex items-center gap-1.5">
                              <span className="shrink-0">{r.clave}</span>
                              {mov && (
                                <Badge
                                  variant={mov.variant}
                                  className="text-xs h-4 px-1 shrink-0"
                                >
                                  {mov.label}
                                </Badge>
                              )}
                            </div>
                          </td>
                          <td className="px-2 py-1 max-w-0">
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <div className="truncate whitespace-nowrap overflow-hidden text-ellipsis cursor-default">
                                  {r.concepto}
                                </div>
                              </TooltipTrigger>
                              <TooltipContent
                                side="top"
                                align="start"
                                className="max-w-md whitespace-normal"
                              >
                                {r.concepto}
                              </TooltipContent>
                            </Tooltip>
                          </td>
                          <td className="px-2 py-1 text-muted-foreground whitespace-nowrap overflow-hidden text-ellipsis">
                            {r.unidad ?? "—"}
                          </td>
                          <td className="px-2 py-1 text-right tabular-nums whitespace-nowrap">
                            {formatCantidad(r.cantidad)}
                          </td>
                          <td className="px-2 py-1 text-right tabular-nums whitespace-nowrap">
                            {r.precio_unitario != null ? formatMXN(Number(r.precio_unitario)) : "—"}
                          </td>
                          <td
                            className={`px-2 py-1 text-right tabular-nums whitespace-nowrap ${
                              esOC && valor < 0 ? "text-destructive" : ""
                            }`}
                          >
                            {formatMXN(valor)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </Card>
            </TooltipProvider>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

