"use client";

import { useMemo, useState, useRef } from "react";
import { useServerFn } from "@/lib/server-fn/client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getOrCreateBorrador,
  guardarRenglonesEstimacion,
} from "@/lib/api-client/estimaciones.functions";
import { calcularSemana, formatRangoSemana } from "@/lib/estimacion-utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { formatMXN } from "@/lib/format";
import { toast } from "@/lib/toast";
import { useSacudir } from "@/components/anim/useSacudir";
import { Save, AlertTriangle, Search } from "lucide-react";

type VigenteRow = {
  clave: string;
  concepto: string;
  unidad: string | null;
  cantidad: number | null;
  precio_unitario: number | null;
  importe: number;
  es_grupo: boolean;
  nivel: number;
  origen: "base" | "modificada" | "agregada";
};

export function CapturaEstimacionSheet({
  obraId,
  semanaInicio,
  onClose,
  onSaved,
}: {
  obraId: string;
  semanaInicio: string; // YYYY-MM-DD (lunes)
  onClose: () => void;
  onSaved?: () => void;
}) {
  const qc = useQueryClient();
  const fetchBorrador = useServerFn(getOrCreateBorrador);
  const q = useQuery({
    queryKey: ["estimacion-borrador", obraId, semanaInicio],
    queryFn: () => fetchBorrador({ data: { obraId, semanaInicio } }),
  });

  const [cantidades, setCantidades] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState("");

  const [initialized, setInitialized] = useState(false);

  // Inicializar cantidades con lo capturado previamente
  if (!initialized && q.data?.capturados) {
    const init: Record<string, string> = {};
    for (const [k, v] of Object.entries(q.data.capturados)) {
      init[k] = String(v);
    }
    setCantidades(init);
    setInitialized(true);
  }

  const vigente = (q.data?.vigente ?? []) as VigenteRow[];
  const acumuladoPrevio = (q.data?.acumuladoPrevio ?? {}) as Record<string, number>;
  const estimacion = q.data?.estimacion;
  const semana = calcularSemana(semanaInicio);
  const semanaActual = calcularSemana(new Date()).inicio;
  const soloLectura = semanaInicio !== semanaActual;

  // Calcular validaciones y totales en cliente
  const computed = useMemo(() => {
    let totalSemana = 0;
    let totalAcum = 0;
    let totalVigente = 0;
    const erroresPorClave = new Map<string, string>();
    for (const r of vigente) {
      if (r.es_grupo) continue;
      const cantStr = cantidades[r.clave] ?? "";
      const cant = Number(cantStr || 0);
      const pu = Number(r.precio_unitario ?? 0);
      const cantVig = Number(r.cantidad ?? 0);
      const acumPrev = Number(acumuladoPrevio[r.clave] ?? 0);
      const nuevoAcum = acumPrev + (Number.isFinite(cant) ? cant : 0);
      if (cant > 0) totalSemana += cant * pu;
      totalAcum += nuevoAcum * pu;
      totalVigente += cantVig * pu;
      if (cantVig > 0 && nuevoAcum > cantVig + 0.0001) {
        erroresPorClave.set(
          r.clave,
          `Excede vigente por ${(nuevoAcum - cantVig).toLocaleString("es-MX", {
            maximumFractionDigits: 2,
          })}`,
        );
      }
    }
    return { totalSemana, totalAcum, totalVigente, erroresPorClave };
  }, [vigente, cantidades, acumuladoPrevio]);

  const visibleRows = useMemo(() => {
    const f = filter.trim().toLowerCase();
    if (!f) return vigente;
    return vigente.filter(
      (r) => r.clave.toLowerCase().includes(f) || r.concepto.toLowerCase().includes(f),
    );
  }, [vigente, filter]);

  const guardar = useServerFn(guardarRenglonesEstimacion);
  const guardarM = useMutation({
    mutationFn: guardar,
    onSuccess: () => {
      toast.success("Borrador guardado");
      qc.invalidateQueries({ queryKey: ["estimaciones", obraId] });
      qc.invalidateQueries({ queryKey: ["estimacion-borrador", obraId, semanaInicio] });
      onSaved?.();
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // El toast dice qué falló; la sacudida dice dónde. Solo en validación local.
  const sacudirRef = useRef<HTMLDivElement>(null);
  const sacudir = useSacudir(sacudirRef);

  const handleGuardar = () => {
    if (!estimacion) return;
    if (computed.erroresPorClave.size > 0) {
      sacudir();
      toast.error("Hay conceptos que exceden el vigente. Corrige antes de guardar.");
      return;
    }
    const renglones = Object.entries(cantidades)
      .map(([k, v]) => ({ renglon_clave: k, cantidad_ejecutada: Number(v || 0) }))
      .filter((r) => Number.isFinite(r.cantidad_ejecutada) && r.cantidad_ejecutada > 0);

    guardarM.mutate({ data: { estimacionId: estimacion.id, renglones } });
  };

  const pctAvance =
    computed.totalVigente > 0 ? (computed.totalAcum / computed.totalVigente) * 100 : 0;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        ref={sacudirRef}
        style={{ width: "min(calc(100vw - 2rem), 1600px)" }}
        className="flex h-[calc(100dvh-2rem)] max-h-[calc(100dvh-2rem)] max-w-[1600px] flex-col gap-4 overflow-hidden p-4 sm:p-6"
      >
        <DialogHeader className="pr-10">
          <DialogTitle className="flex items-center gap-2 flex-wrap">
            Estimación semanal
            <Badge variant={soloLectura ? "default" : "secondary"}>
              {soloLectura ? "Cerrada" : "Activa"}
            </Badge>
            <span className="ml-auto text-sm text-muted-foreground">
              {formatRangoSemana(semana.inicio, semana.fin)}
            </span>
          </DialogTitle>
        </DialogHeader>

        {q.isLoading ? (
          <p className="text-sm text-muted-foreground">Cargando…</p>
        ) : !q.data?.hasBase ? (
          <Card className="border-dashed p-8 text-center text-sm text-muted-foreground">
            No hay presupuesto base autorizado. No es posible estimar todavía.
          </Card>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatCard label="Producción semana" value={formatMXN(computed.totalSemana)} />
              <StatCard label="Acumulado a la fecha" value={formatMXN(computed.totalAcum)} />
              <StatCard label="Total vigente" value={formatMXN(computed.totalVigente)} />
              <StatCard
                label="% Avance"
                value={`${pctAvance.toFixed(1)}%`}
                tone={pctAvance > 100 ? "destructive" : "default"}
              />
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-2 top-2.5 size-4 text-muted-foreground" />
                <Input
                  className="pl-8"
                  placeholder="Buscar por clave o concepto…"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                />
              </div>
              {computed.erroresPorClave.size > 0 && (
                <Badge variant="destructive" className="gap-1">
                  <AlertTriangle className="size-3" /> {computed.erroresPorClave.size} con exceso
                </Badge>
              )}
            </div>

            <TooltipProvider delayDuration={200}>
              <Card className="min-h-0 flex-1 overflow-auto">
                <table className="w-full min-w-[760px] text-xs table-fixed">
                  <colgroup>
                    <col className="w-24" />
                    <col />
                    <col className="w-14" />
                    <col className="w-20" />
                    <col className="w-20" />
                    <col className="w-24" />
                    <col className="w-28" />
                    <col className="w-16" />
                  </colgroup>
                  <thead className="bg-muted/50 text-[11px] uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th className="text-center px-2 py-1.5">Clave</th>
                      <th className="text-center px-2 py-1.5">Concepto</th>
                      <th className="text-center px-2 py-1.5">Un.</th>
                      <th className="text-center px-2 py-1.5">Cant. vig.</th>
                      <th className="text-center px-2 py-1.5">Acum. previo</th>
                      <th className="text-center px-2 py-1.5">Esta semana</th>
                      <th className="text-center px-2 py-1.5">Importe sem.</th>
                      <th className="text-center px-2 py-1.5">% Acum.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRows.map((r) => {
                      const cantStr = cantidades[r.clave] ?? "";
                      const cant = Number(cantStr || 0);
                      const pu = Number(r.precio_unitario ?? 0);
                      const acumPrev = Number(acumuladoPrevio[r.clave] ?? 0);
                      const nuevoAcum = acumPrev + (Number.isFinite(cant) ? cant : 0);
                      const cantVig = Number(r.cantidad ?? 0);
                      const err = computed.erroresPorClave.get(r.clave);
                      const pct = cantVig > 0 ? (nuevoAcum / cantVig) * 100 : 0;
                      const importeSem = cant > 0 ? cant * pu : 0;
                      return (
                        <tr
                          key={r.clave}
                          className={`border-t border-border ${r.es_grupo ? "bg-muted/30 font-medium" : ""}`}
                        >
                          <td
                            className="px-2 py-1 tabular-nums whitespace-nowrap overflow-hidden text-ellipsis text-center"
                            style={{ paddingLeft: `${0.5 + (r.nivel - 1) * 1}rem` }}
                          >
                            {r.clave}
                          </td>
                          <td className="px-2 py-1 max-w-0 text-left">
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <div className="truncate whitespace-nowrap overflow-hidden text-ellipsis cursor-default text-left">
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
                          <td className="px-2 py-1 text-muted-foreground whitespace-nowrap overflow-hidden text-ellipsis text-center">
                            {r.unidad ?? "—"}
                          </td>
                          <td className="px-2 py-1 text-center tabular-nums whitespace-nowrap">
                            {r.es_grupo
                              ? "—"
                              : cantVig.toLocaleString("es-MX", { maximumFractionDigits: 2 })}
                          </td>
                          <td className="px-2 py-1 text-center tabular-nums text-muted-foreground whitespace-nowrap">
                            {r.es_grupo
                              ? "—"
                              : acumPrev > 0
                                ? acumPrev.toLocaleString("es-MX", { maximumFractionDigits: 2 })
                                : "—"}
                          </td>
                          <td className="px-2 py-1 text-center whitespace-nowrap">
                            {r.es_grupo ? (
                              <span className="text-muted-foreground">—</span>
                            ) : (
                              <Input
                                type="number"
                                inputMode="decimal"
                                step="any"
                                min={0}
                                disabled={soloLectura}
                                value={cantStr}
                                onChange={(e) =>
                                  setCantidades((s) => ({ ...s, [r.clave]: e.target.value }))
                                }
                                className={`h-7 text-xs text-center tabular-nums ${err ? "border-destructive focus-visible:ring-destructive" : ""}`}
                                title={err ?? ""}
                              />
                            )}
                          </td>
                          <td className="px-2 py-1 text-center tabular-nums whitespace-nowrap">
                            {r.es_grupo ? "—" : importeSem > 0 ? formatMXN(importeSem) : "—"}
                          </td>
                          <td
                            className={`px-2 py-1 text-center tabular-nums whitespace-nowrap ${pct > 100 ? "text-destructive font-medium" : ""}`}
                          >
                            {r.es_grupo ? "—" : `${pct.toFixed(0)}%`}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </Card>
            </TooltipProvider>

            {!soloLectura && (
              <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t bg-background pt-3">
                <Button
                  disabled={guardarM.isPending || computed.erroresPorClave.size > 0}
                  onClick={handleGuardar}
                  title={
                    computed.erroresPorClave.size > 0
                      ? "Hay conceptos que exceden el vigente. Corrige antes de guardar."
                      : undefined
                  }
                >
                  <Save className="size-4 mr-1" />
                  {guardarM.isPending ? "Guardando…" : "Guardar"}
                </Button>
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function StatCard({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "destructive";
}) {
  return (
    <Card
      className={`p-3 ${tone === "destructive" ? "border-destructive/40 bg-destructive/5" : ""}`}
    >
      <p className="text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
      <p
        className={`mt-1 text-base font-semibold ${tone === "destructive" ? "text-destructive" : ""}`}
      >
        {value}
      </p>
    </Card>
  );
}


