"use client";

import { useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { formatCantidad, formatMXN } from "@/lib/format";
import { anchoColumnaClave, claseFilaPresupuesto } from "@/lib/presupuesto-utils";
import { cn } from "@/lib/utils";

export type VigenteRow = {
  clave: string;
  concepto?: string | null;
  unidad?: string | null;
  cantidad?: number | null;
  precio_unitario?: number | null;
  importe?: number | null;
  nivel?: number;
  es_grupo?: boolean;
  origen?: "base" | "modificada" | "agregada" | "eliminada" | string;
  cantidad_base?: number | null;
  pu_base?: number | null;
  cantidad_modificada?: boolean;
  pu_modificado?: boolean;
};

type Filtro = "todos" | "cambios" | "sin-eliminados";

const fmtNum = formatCantidad;

const fmtDelta = (v: number) => `${v > 0 ? "+" : ""}${formatMXN(v)}`;

// Sellos de estado (DESIGN.md, Stamp Rule): tag de 20 px con fondo claro y tinta oscura.
const SELLO: Record<string, { label: string; className: string }> = {
  modificada: {
    label: "Modificado",
    className: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200",
  },
  agregada: {
    label: "Nuevo",
    className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200",
  },
  eliminada: {
    label: "Eliminado",
    className: "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200",
  },
};

const esCambio = (r: VigenteRow) =>
  !r.es_grupo && (r.origen === "modificada" || r.origen === "agregada" || r.origen === "eliminada");

/** Claves que anteceden a `clave` (1.2.3 → 1, 1.2). */
function ancestros(clave: string): string[] {
  const partes = clave.split(".");
  return partes.slice(0, -1).map((_, i) => partes.slice(0, i + 1).join("."));
}

export function VigenteTable({
  rows,
  filtros = true,
  llenar = false,
}: {
  rows: VigenteRow[];
  /** Muestra los filtros rápidos (Todos, Solo cambios, Ocultar eliminados). */
  filtros?: boolean;
  /** Ocupa el alto disponible de un contenedor flex (p. ej. un diálogo) en vez de limitarse a 70vh. */
  llenar?: boolean;
}) {
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [expandidas, setExpandidas] = useState<Set<string>>(() => new Set());

  const conteo = useMemo(() => {
    const c = { modificada: 0, agregada: 0, eliminada: 0 };
    for (const r of rows) {
      if (esCambio(r)) c[r.origen as keyof typeof c]++;
    }
    return c;
  }, [rows]);
  const totalCambios = conteo.modificada + conteo.agregada + conteo.eliminada;

  const total = useMemo(
    () => rows.filter((r) => (r.nivel ?? 1) === 1).reduce((s, r) => s + Number(r.importe ?? 0), 0),
    [rows],
  );

  // Se calcula sobre todas las filas para que el ancho no salte al filtrar.
  const anchoClave = useMemo(
    () => anchoColumnaClave(rows, { sangriaRem: 0.75, extraRem: 1 }),
    [rows],
  );

  const visibles = useMemo(() => {
    if (filtro === "sin-eliminados") return rows.filter((r) => r.origen !== "eliminada");
    if (filtro === "cambios") {
      // Cambios más sus partidas, para conservar el contexto de dónde está cada uno.
      const incluir = new Set<string>();
      for (const r of rows) {
        if (!esCambio(r)) continue;
        incluir.add(r.clave);
        for (const a of ancestros(r.clave)) incluir.add(a);
      }
      return rows.filter((r) => incluir.has(r.clave));
    }
    return rows;
  }, [rows, filtro]);

  const toggle = (clave: string) =>
    setExpandidas((prev) => {
      const next = new Set(prev);
      if (next.has(clave)) next.delete(clave);
      else next.add(clave);
      return next;
    });

  if (rows.length === 0) {
    return <p className="text-sm text-muted-foreground">Sin renglones.</p>;
  }

  const highlightClass =
    "inline-block rounded-sm bg-amber-100 px-1.5 font-medium text-amber-900 dark:bg-amber-950/40 dark:text-amber-200 cursor-help";

  return (
    <TooltipProvider delayDuration={200}>
      <div className={cn("flex flex-col gap-2", llenar && "min-h-0 flex-1")}>
        {filtros && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <ToggleGroup
              type="single"
              size="sm"
              variant="outline"
              value={filtro}
              onValueChange={(v) => v && setFiltro(v as Filtro)}
              aria-label="Filtrar renglones"
            >
              <ToggleGroupItem value="todos">Todos</ToggleGroupItem>
              <ToggleGroupItem value="cambios" disabled={totalCambios === 0}>
                Solo cambios{totalCambios > 0 ? ` (${totalCambios})` : ""}
              </ToggleGroupItem>
              <ToggleGroupItem value="sin-eliminados" disabled={conteo.eliminada === 0}>
                Ocultar eliminados
              </ToggleGroupItem>
            </ToggleGroup>
            {totalCambios > 0 && (
              <p className="text-xs text-muted-foreground">
                {[
                  conteo.modificada && `${conteo.modificada} modificados`,
                  conteo.agregada && `${conteo.agregada} nuevos`,
                  conteo.eliminada && `${conteo.eliminada} eliminados`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            )}
          </div>
        )}

        <Card className={cn("overflow-auto", llenar ? "min-h-0 flex-1" : "max-h-[70vh]")}>
          <table className="w-full min-w-[760px] text-xs table-fixed border-separate border-spacing-0">
            <colgroup>
              <col style={{ width: anchoClave }} />
              <col />
              <col className="w-24" />
              <col className="w-16" />
              <col className="w-24" />
              <col className="w-28" />
              <col className="w-32" />
            </colgroup>
            <thead className="sticky top-0 z-10 bg-muted text-[11px] uppercase tracking-wider text-muted-foreground">
              <tr>
                <th scope="col" className="text-left px-2 py-1.5 border-b border-border">
                  Clave
                </th>
                <th scope="col" className="text-left px-2 py-1.5 border-b border-border">
                  Concepto
                </th>
                <th scope="col" className="text-left px-2 py-1.5 border-b border-border">
                  Cambio
                </th>
                <th scope="col" className="text-left px-2 py-1.5 border-b border-border">
                  Unidad
                </th>
                <th scope="col" className="text-right px-2 py-1.5 border-b border-border">
                  Cantidad
                </th>
                <th scope="col" className="text-right px-2 py-1.5 border-b border-border">
                  PU
                </th>
                <th scope="col" className="text-right px-2 py-1.5 border-b border-border">
                  Importe
                </th>
              </tr>
            </thead>
            <tbody>
              {visibles.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-2 py-6 text-center text-muted-foreground">
                    No hay renglones con este filtro.
                  </td>
                </tr>
              )}
              {visibles.map((r) => {
                const eliminada = r.origen === "eliminada";
                // Solo los conceptos del base modificados tienen valor anterior que comparar.
                const conAntes = r.origen === "modificada";
                const modCant = conAntes && r.cantidad_modificada;
                const modPU = conAntes && r.pu_modificado;
                const cantAntes = r.cantidad_base ?? r.cantidad ?? null;
                const puAntes = r.pu_base ?? r.precio_unitario ?? null;
                const importeAntes = Number(cantAntes ?? 0) * Number(puAntes ?? 0);
                const deltaImporte = Number(r.importe ?? 0) - importeAntes;
                const sello = !r.es_grupo ? SELLO[r.origen ?? ""] : undefined;
                const expandida = expandidas.has(r.clave);
                const rowClass = eliminada
                  ? "bg-muted/30 text-muted-foreground"
                  : claseFilaPresupuesto(r.nivel ?? (r.es_grupo ? 2 : 3), r.es_grupo);

                const detalleCambio = (campo: "cantidad" | "pu") => (
                  <TooltipContent side="top" className="text-xs">
                    <p>
                      {campo === "cantidad" ? "Cantidad" : "PU"}:{" "}
                      {campo === "cantidad"
                        ? `${fmtNum(cantAntes)} → ${fmtNum(r.cantidad)}`
                        : `${puAntes != null ? formatMXN(Number(puAntes)) : "—"} → ${
                            r.precio_unitario != null ? formatMXN(Number(r.precio_unitario)) : "—"
                          }`}
                    </p>
                    <p>
                      Importe: {formatMXN(importeAntes)} → {formatMXN(Number(r.importe ?? 0))} (
                      {fmtDelta(deltaImporte)})
                    </p>
                  </TooltipContent>
                );

                return (
                  <tr key={r.clave} className={rowClass}>
                    <td
                      className="px-2 py-1 tabular-nums whitespace-nowrap border-t border-border"
                      style={{ paddingLeft: `${0.5 + ((r.nivel ?? 1) - 1) * 0.75}rem` }}
                      title={r.clave}
                    >
                      {r.clave}
                    </td>
                    <td className="px-2 py-1 border-t border-border">
                      {r.concepto ? (
                        <button
                          type="button"
                          onClick={() => toggle(r.clave)}
                          aria-expanded={expandida}
                          className="flex w-full min-w-0 items-start gap-1 text-left hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
                        >
                          <ChevronRight
                            aria-hidden
                            className={cn(
                              "mt-0.5 size-3 shrink-0 text-muted-foreground transition-transform",
                              expandida && "rotate-90",
                            )}
                          />
                          <span
                            className={cn(
                              "min-w-0",
                              expandida ? "whitespace-normal break-words" : "truncate",
                              eliminada && "line-through",
                            )}
                          >
                            {r.concepto}
                          </span>
                        </button>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-2 py-1 border-t border-border">
                      {sello && (
                        <span
                          className={cn(
                            "inline-flex h-5 items-center rounded px-1.5 text-[11px] font-medium",
                            sello.className,
                          )}
                        >
                          {sello.label}
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-1 text-muted-foreground whitespace-nowrap overflow-hidden text-ellipsis border-t border-border">
                      {r.es_grupo ? "—" : (r.unidad ?? "—")}
                    </td>
                    <td className="px-2 py-1 text-right tabular-nums whitespace-nowrap border-t border-border">
                      {r.es_grupo ? (
                        "—"
                      ) : eliminada ? (
                        <span>0</span>
                      ) : modCant ? (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span tabIndex={0} className={highlightClass}>
                              {fmtNum(r.cantidad)}
                            </span>
                          </TooltipTrigger>
                          {detalleCambio("cantidad")}
                        </Tooltip>
                      ) : (
                        fmtNum(r.cantidad)
                      )}
                    </td>
                    <td className="px-2 py-1 text-right tabular-nums whitespace-nowrap border-t border-border">
                      {r.es_grupo ? (
                        "—"
                      ) : modPU ? (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span tabIndex={0} className={highlightClass}>
                              {r.precio_unitario != null
                                ? formatMXN(Number(r.precio_unitario))
                                : "—"}
                            </span>
                          </TooltipTrigger>
                          {detalleCambio("pu")}
                        </Tooltip>
                      ) : r.precio_unitario != null ? (
                        formatMXN(Number(r.precio_unitario))
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-2 py-1 text-right tabular-nums whitespace-nowrap border-t border-border">
                      {eliminada
                        ? formatMXN(0)
                        : r.importe != null
                          ? formatMXN(Number(r.importe))
                          : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="sticky bottom-0 z-10 bg-muted">
              <tr>
                <td
                  colSpan={6}
                  className="px-2 py-2 text-right text-[11px] uppercase tracking-wider text-muted-foreground border-t border-border"
                >
                  {filtro === "todos" ? "Total" : "Total del presupuesto"}
                </td>
                <td className="px-2 py-2 text-right font-semibold tabular-nums whitespace-nowrap border-t border-border">
                  {formatMXN(total)}
                </td>
              </tr>
            </tfoot>
          </table>
        </Card>
      </div>
    </TooltipProvider>
  );
}
