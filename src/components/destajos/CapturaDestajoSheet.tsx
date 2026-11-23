"use client";

import { useEffect, useMemo, useState, useRef } from "react";
import { useServerFn } from "@/lib/server-fn/client";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  getDestajoPresupuesto,
  guardarRenglonesDestajo,
} from "@/lib/api-client/destajos.functions";
import { procesarRenglones, calcularClavesPadre, type RenglonInput } from "@/lib/presupuesto-utils";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Plus, Trash2, AlertCircle, CheckCircle2 } from "lucide-react";
import { toast } from "@/lib/toast";
import { useSacudir } from "@/components/anim/useSacudir";
import { formatMXN } from "@/lib/format";

type RowDraft = RenglonInput & { _id: string };

let _id = 0;
const nextId = () => `r${++_id}`;
const emptyRow = (): RowDraft => ({
  _id: nextId(),
  clave: "",
  concepto: "",
  unidad: "",
  cantidad: null,
  precio_unitario: null,
});

export function CapturaDestajoSheet({
  presupuestoDestajoId,
  onClose,
  onSaved,
}: {
  presupuestoDestajoId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const fetchOne = useServerFn(getDestajoPresupuesto);
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["destajo-presupuesto", presupuestoDestajoId],
    queryFn: () => fetchOne({ data: { id: presupuestoDestajoId } }),
  });

  const [rows, setRows] = useState<RowDraft[]>([emptyRow()]);
  const [activeRowId, setActiveRowId] = useState<string | null>(null);

  useEffect(() => {
    if (data?.renglones && data.renglones.length > 0) {
      setRows(
        data.renglones.map((r: any) => ({
          _id: nextId(),
          clave: r.clave,
          concepto: r.concepto,
          unidad: r.unidad ?? "",
          cantidad: r.cantidad,
          precio_unitario: r.precio_unitario,
        })),
      );
      setActiveRowId(null);
    }
  }, [data]);

  const updateRow = (id: string, patch: Partial<RowDraft>) =>
    setRows((rs) => rs.map((r) => (r._id === id ? { ...r, ...patch } : r)));
  const removeRow = (id: string) => {
    let nextActive: string | null = activeRowId;
    setRows((rs) => {
      if (activeRowId === id) {
        const idx = rs.findIndex((r) => r._id === id);
        nextActive = rs[idx - 1]?._id ?? rs[idx + 1]?._id ?? null;
      }
      return rs.filter((r) => r._id !== id);
    });
    setActiveRowId(nextActive);
  };
  const addRow = () => {
    const newRow = emptyRow();
    setRows((rs) => {
      if (!activeRowId) return [...rs, newRow];
      const idx = rs.findIndex((r) => r._id === activeRowId);
      if (idx === -1) return [...rs, newRow];
      const next = [...rs];
      next.splice(idx + 1, 0, newRow);
      return next;
    });
    setActiveRowId(newRow._id);
  };
  const handleRowActivate = (id: string) => () => setActiveRowId(id);

  const calc = useMemo(() => {
    const input: RenglonInput[] = rows
      .filter((r) => r.clave.trim() || r.concepto.trim())
      .map((r) => ({
        clave: r.clave.trim(),
        concepto: r.concepto.trim(),
        unidad: r.unidad?.toString().trim() || null,
        cantidad: r.cantidad,
        precio_unitario: r.precio_unitario,
      }));
    return procesarRenglones(input);
  }, [rows]);

  const erroresPorClave = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const e of calc.errores) {
      const ex = map.get(e.clave) ?? [];
      map.set(e.clave, [...ex, ...e.errores]);
    }
    return map;
  }, [calc.errores]);

  const importePorClave = useMemo(() => {
    const m = new Map<string, number>();
    if (calc.errores.length === 0) for (const r of calc.renglones) m.set(r.clave, r.importe);
    return m;
  }, [calc]);

  const clavesPadre = useMemo(() => calcularClavesPadre(rows.map((r) => r.clave)), [rows]);

  const guardar = useServerFn(guardarRenglonesDestajo);
  const guardarM = useMutation({
    mutationFn: guardar,
    onSuccess: () => {
      toast.success("Renglones guardados");
      onSaved();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const presupuesto = data?.presupuesto as any;
  const editable = presupuesto?.estatus === "borrador";

  // El toast dice qué falló; la sacudida dice dónde. Solo en validación local.
  const sacudirRef = useRef<HTMLDivElement>(null);
  const sacudir = useSacudir(sacudirRef);

  const handleGuardar = () => {
    if (calc.errores.length > 0) {
      sacudir();
      toast.error("Corrige los errores antes de guardar");
      return;
    }
    const payload = rows
      .filter((r) => r.clave.trim())
      .map((r) => ({
        clave: r.clave.trim(),
        concepto: r.concepto.trim(),
        unidad: r.unidad?.toString().trim() || null,
        cantidad: r.cantidad,
        precio_unitario: r.precio_unitario,
      }));
    guardarM.mutate({ data: { presupuestoDestajoId, renglones: payload } });
  };

  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent ref={sacudirRef} side="right" className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle>
            Presupuesto base
            {presupuesto && (
              <Badge className="ml-2" variant="outline">
                {presupuesto.estatus}
              </Badge>
            )}
          </SheetTitle>
        </SheetHeader>

        {isLoading ? (
          <p className="text-sm text-muted-foreground mt-6">Cargando…</p>
        ) : isError && !data ? (
          <div role="alert" className="mt-6 space-y-3">
            <p className="text-sm text-destructive">
              No se pudo cargar el presupuesto del destajo.
            </p>
            <Button variant="outline" onClick={() => void refetch()}>
              Reintentar
            </Button>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            {presupuesto?.obra_destajos && (
              <Card className="p-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                    Destajo
                  </p>
                  <p className="text-sm font-medium">
                    {presupuesto.obra_destajos.numero
                      ? `#${presupuesto.obra_destajos.numero} · `
                      : ""}
                    {presupuesto.obra_destajos.nombre}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                    Destajista
                  </p>
                  <p className="text-sm font-medium">
                    {presupuesto.obra_destajos.trabajadores?.nombre_completo ?? "—"}
                    {presupuesto.obra_destajos.trabajadores?.puesto
                      ? ` · ${presupuesto.obra_destajos.trabajadores.puesto}`
                      : ""}
                  </p>
                </div>
              </Card>
            )}

            <div className="flex items-center gap-2 flex-wrap">
              {editable && (
                <Button size="sm" variant="ghost" onClick={addRow}>
                  <Plus className="size-4 mr-1" /> Agregar renglón
                </Button>
              )}
              <div className="ml-auto">
                {calc.errores.length > 0 ? (
                  <Badge variant="destructive" className="gap-1">
                    <AlertCircle className="size-3" />
                    {calc.errores.length} error(es)
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="gap-1">
                    <CheckCircle2 className="size-3" />
                    Total {formatMXN(calc.montoTotal)}
                  </Badge>
                )}
              </div>
            </div>

            <Card className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="text-left p-2 w-24">Clave</th>
                    <th className="text-left p-2">Concepto</th>
                    <th className="text-left p-2 w-20">Unidad</th>
                    <th className="text-right p-2 w-24">Cantidad</th>
                    <th className="text-right p-2 w-24">PU</th>
                    <th className="text-right p-2 w-28">Importe</th>
                    <th className="w-10"></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, index) => {
                    const claveTrim = r.clave.trim();
                    const errs = erroresPorClave.get(claveTrim) ?? [];
                    const importe = importePorClave.get(claveTrim) ?? 0;
                    const esPadre = claveTrim !== "" && clavesPadre.has(claveTrim);
                    const esActivo = activeRowId === r._id;
                    return (
                      <tr
                        key={r._id}
                        onFocus={handleRowActivate(r._id)}
                        onMouseDown={handleRowActivate(r._id)}
                        className={`border-t border-border cursor-pointer transition-colors ${
                          errs.length
                            ? "bg-destructive/5"
                            : esPadre
                              ? "bg-accent/40 font-medium"
                              : esActivo
                                ? "bg-muted/60"
                                : "hover:bg-muted/20"
                        } ${esActivo ? "ring-1 ring-inset ring-primary/20" : ""}`}
                      >
                        <td className="p-1">
                          <Input
                            aria-label={`Clave, renglón ${index + 1}`}
                            aria-describedby={errs.length ? `errores-${r._id}` : undefined}
                            value={r.clave}
                            disabled={!editable}
                            onChange={(e) => updateRow(r._id, { clave: e.target.value })}
                            placeholder="1.1"
                            className="h-8"
                          />
                        </td>
                        <td className="p-1">
                          <Input
                            aria-label={`Concepto, renglón ${index + 1}`}
                            aria-describedby={errs.length ? `errores-${r._id}` : undefined}
                            value={r.concepto}
                            disabled={!editable}
                            onChange={(e) => updateRow(r._id, { concepto: e.target.value })}
                            placeholder="Concepto"
                            className="h-8"
                          />
                          {errs.length > 0 && (
                            <p id={`errores-${r._id}`} className="text-xs text-destructive mt-1">
                              {errs.join(" · ")}
                            </p>
                          )}
                        </td>
                        {esPadre ? (
                          <>
                            <td className="p-2 text-center text-muted-foreground">—</td>
                            <td className="p-2 text-center text-muted-foreground">—</td>
                            <td className="p-2 text-center text-muted-foreground">—</td>
                          </>
                        ) : (
                          <>
                            <td className="p-1">
                              <Input
                                aria-label={`Unidad, renglón ${index + 1}`}
                                aria-describedby={errs.length ? `errores-${r._id}` : undefined}
                                value={r.unidad ?? ""}
                                disabled={!editable}
                                onChange={(e) => updateRow(r._id, { unidad: e.target.value })}
                                placeholder="m2"
                                className="h-8"
                              />
                            </td>
                            <td className="p-1">
                              <Input
                                aria-label={`Cantidad, renglón ${index + 1}`}
                                aria-describedby={errs.length ? `errores-${r._id}` : undefined}
                                type="number"
                                disabled={!editable}
                                value={r.cantidad ?? ""}
                                onChange={(e) =>
                                  updateRow(r._id, {
                                    cantidad: e.target.value === "" ? null : Number(e.target.value),
                                  })
                                }
                                className="h-8 text-right"
                              />
                            </td>
                            <td className="p-1">
                              <Input
                                aria-label={`Precio unitario, renglón ${index + 1}`}
                                aria-describedby={errs.length ? `errores-${r._id}` : undefined}
                                type="number"
                                disabled={!editable}
                                value={r.precio_unitario ?? ""}
                                onChange={(e) =>
                                  updateRow(r._id, {
                                    precio_unitario:
                                      e.target.value === "" ? null : Number(e.target.value),
                                  })
                                }
                                className="h-8 text-right"
                              />
                            </td>
                          </>
                        )}
                        <td className="p-2 text-right tabular-nums">{formatMXN(importe)}</td>
                        <td className="p-1 text-right">
                          {editable && (
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8"
                              aria-label={`Quitar renglón ${index + 1}`}
                              onClick={() => removeRow(r._id)}
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Card>

            {presupuesto?.obra_destajos &&
              (() => {
                const aPct = Number(presupuesto.obra_destajos.anticipo_pct ?? 0);
                const fPct = Number(presupuesto.obra_destajos.fondo_garantia_pct ?? 0);
                const sinErrores = calc.errores.length === 0;
                const aMonto = sinErrores ? (calc.montoTotal * aPct) / 100 : null;
                const fMonto = sinErrores ? (calc.montoTotal * fPct) / 100 : null;
                if (aPct === 0 && fPct === 0) {
                  return (
                    <Card className="p-3">
                      <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1">
                        Condiciones del destajo
                      </p>
                      <p className="text-sm text-muted-foreground">
                        Sin anticipo ni fondo de garantía.
                      </p>
                    </Card>
                  );
                }
                return (
                  <Card className="p-3 space-y-3">
                    <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                      Condiciones del destajo
                    </p>
                    {aPct > 0 && (
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-medium">Anticipo</p>
                          <p className="text-xs text-muted-foreground">
                            Se calcula sobre el total y se amortiza con cada estimación. Monto
                            definitivo al autorizar.
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm tabular-nums">{aPct}%</p>
                          <p className="text-sm font-medium tabular-nums">
                            {aMonto === null ? "—" : formatMXN(aMonto)}
                          </p>
                        </div>
                      </div>
                    )}
                    {fPct > 0 && (
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-medium">Fondo de garantía</p>
                          <p className="text-xs text-muted-foreground">
                            Se retiene de cada estimación; el monto mostrado es el acumulado al 100%
                            del contrato.
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm tabular-nums">{fPct}%</p>
                          <p className="text-sm font-medium tabular-nums">
                            {fMonto === null ? "—" : formatMXN(fMonto)}
                          </p>
                        </div>
                      </div>
                    )}
                  </Card>
                );
              })()}

            <div className="flex items-center justify-end gap-2 sticky bottom-0 bg-background py-3">
              <Button variant="outline" onClick={onClose}>
                Cerrar
              </Button>
              {editable && (
                <Button
                  disabled={guardarM.isPending || calc.errores.length > 0}
                  onClick={handleGuardar}
                >
                  {guardarM.isPending ? "Guardando…" : "Guardar borrador"}
                </Button>
              )}
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
