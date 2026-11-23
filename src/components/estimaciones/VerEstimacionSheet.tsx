"use client";

import { useServerFn } from "@/lib/server-fn/client";
import { useQuery } from "@tanstack/react-query";
import { getEstimacion } from "@/lib/api-client/estimaciones.functions";
import { calcularSemana, formatRangoSemana } from "@/lib/estimacion-utils";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { formatMXN } from "@/lib/format";

export function VerEstimacionSheet({
  estimacionId,
  onClose,
}: {
  estimacionId: string;
  onClose: () => void;
}) {
  const fetch = useServerFn(getEstimacion);
  const { data, isLoading } = useQuery({
    queryKey: ["estimacion", estimacionId],
    queryFn: () => fetch({ data: { id: estimacionId } }),
  });

  const est = data?.estimacion;
  const renglones = data?.renglones ?? [];
  const semanaActual = calcularSemana(new Date()).inicio;
  const esActiva = est ? est.semana_inicio === semanaActual : false;

  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="flex flex-wrap items-center gap-2 pr-12 sm:pr-14">
            Estimación #{est?.numero ?? "…"}
            {est && (
              <Badge variant={esActiva ? "secondary" : "default"}>
                {esActiva ? "Activa" : "Cerrada"}
              </Badge>
            )}
            {est && (
              <span className="ml-auto shrink-0 text-base font-semibold">
                {formatMXN(Number(est.monto_total))}
              </span>
            )}
          </SheetTitle>
          {est && (
            <SheetDescription>
              {formatRangoSemana(est.semana_inicio, est.semana_fin)}
            </SheetDescription>
          )}
        </SheetHeader>

        <div className="mt-6">
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Cargando…</p>
          ) : renglones.length === 0 ? (
            <Card className="border-dashed p-8 text-center text-sm text-muted-foreground">
              Sin cantidades capturadas.
            </Card>
          ) : (
            <TooltipProvider delayDuration={200}>
              <Card className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-xs table-fixed">
                  <colgroup>
                    <col className="w-20" />
                    <col />
                    <col className="w-16" />
                    <col className="w-24" />
                    <col className="w-24" />
                    <col className="w-28" />
                  </colgroup>
                  <thead className="bg-muted/50 text-[11px] uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th className="text-left px-2 py-1.5">Clave</th>
                      <th className="text-left px-2 py-1.5">Concepto</th>
                      <th className="text-left px-2 py-1.5">Un.</th>
                      <th className="text-right px-2 py-1.5">Cant. ejec.</th>
                      <th className="text-right px-2 py-1.5">PU</th>
                      <th className="text-right px-2 py-1.5">Importe</th>
                    </tr>
                  </thead>
                  <tbody>
                    {renglones.map((r: any) => (
                      <tr key={r.id} className="border-t border-border">
                        <td className="px-2 py-1 tabular-nums whitespace-nowrap overflow-hidden text-ellipsis">
                          {r.renglon_clave}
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
                          {Number(r.cantidad_ejecutada).toLocaleString("es-MX", {
                            maximumFractionDigits: 2,
                          })}
                        </td>
                        <td className="px-2 py-1 text-right tabular-nums whitespace-nowrap">
                          {formatMXN(Number(r.pu_vigente))}
                        </td>
                        <td className="px-2 py-1 text-right tabular-nums whitespace-nowrap">
                          {formatMXN(Number(r.importe_ejecutado))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            </TooltipProvider>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
