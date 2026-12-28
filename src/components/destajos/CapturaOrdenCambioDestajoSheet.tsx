"use client";

import { useEffect, useMemo, useState, useRef } from "react";
import { useServerFn } from "@/lib/server-fn/client";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  getDestajoPresupuesto,
  getVigenteDestajo,
  guardarRenglonesOCDestajo,
} from "@/lib/api-client/destajos.functions";
import {
  procesarOrdenCambio,
  calcularClavesPadre,
  validarMovimientosEstimados,
  type OCInput,
} from "@/lib/presupuesto-utils";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Trash2, AlertCircle, CheckCircle2, Eye } from "lucide-react";
import { VigenteViewerDialog } from "@/components/presupuesto/VigenteViewerDialog";
import { toast } from "@/lib/toast";
import { useSacudir } from "@/components/anim/useSacudir";
import { formatMXN } from "@/lib/format";

type RowDraft = OCInput & { _id: string };

let _id = 0;
const nextId = () => `oc${++_id}`;
const emptyRow = (): RowDraft => ({
  _id: nextId(),
  clave: "",
  tipo_movimiento: "modificacion",
  concepto: "",
  unidad: "",
  cantidad: null,
  precio_unitario: null,
});

export function CapturaOrdenCambioDestajoSheet({
  destajoId,
  presupuestoDestajoId,
  onClose,
  onSaved,
}: {
  destajoId: string;
  presupuestoDestajoId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const fetchOne = useServerFn(getDestajoPresupuesto);
  const { data, isLoading } = useQuery({
    queryKey: ["destajo-presupuesto", presupuestoDestajoId],
    queryFn: () => fetchOne({ data: { id: presupuestoDestajoId } }),
  });
  const fetchVig = useServerFn(getVigenteDestajo);
  const vigQ = useQuery({
    queryKey: ["destajo-vigente", destajoId],
    queryFn: () => fetchVig({ data: { destajoId } }),
  });

  const [rows, setRows] = useState<RowDraft[]>([emptyRow()]);
  const [showVigente, setShowVigente] = useState(false);

  useEffect(() => {
    if (data?.renglones && data.renglones.length > 0) {
      setRows(
        data.renglones.map((r: any) => ({
          _id: nextId(),
          clave: r.clave,
          tipo_movimiento: r.tipo_movimiento as OCInput["tipo_movimiento"],
          concepto: r.concepto ?? "",
          unidad: r.unidad ?? "",
          cantidad: r.cantidad,
          precio_unitario: r.precio_unitario,
        })),
      );
    }
  }, [data]);

  const vigente = (vigQ.data?.vigente ?? []) as any[];
  const acumuladoEstimado = useMemo<Record<string, number>>(
    () => vigQ.data?.acumuladoEstimado ?? {},
    [vigQ.data],
  );
  const updateRow = (id: string, patch: Partial<RowDraft>) =>
    setRows((rs) => rs.map((r) => (r._id === id ? { ...r, ...patch } : r)));
  const removeRow = (id: string) => setRows((rs) => rs.filter((r) => r._id !== id));
  const addRow = () => setRows((rs) => [...rs, emptyRow()]);

  const calc = useMemo(() => {
    const input: OCInput[] = rows
      .filter((r) => r.clave.trim())
      .map((r) => ({
        clave: r.clave.trim(),
        tipo_movimiento: r.tipo_movimiento,
        concepto: r.concepto?.toString().trim() || undefined,
        unidad: r.unidad?.toString().trim() || null,
        cantidad: r.cantidad,
        precio_unitario: r.precio_unitario,
      }));
    const resultado = procesarOrdenCambio(vigente as any, input);
    return {
      ...resultado,
      errores: [...resultado.errores, ...validarMovimientosEstimados(input, acumuladoEstimado)],
    };
  }, [rows, vigente, acumuladoEstimado]);

  const erroresPorClave = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const e of calc.errores) {
      const ex = map.get(e.clave) ?? [];
      map.set(e.clave, [...ex, ...e.errores]);
    }
    return map;
  }, [calc.errores]);

  const clavesPadre = useMemo(() => calcularClavesPadre(rows.map((r) => r.clave)), [rows]);

  const guardar = useServerFn(guardarRenglonesOCDestajo);
  const guardarM = useMutation({
    mutationFn: guardar,
    onSuccess: () => {
      toast.success("OC guardada");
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
        tipo_movimiento: r.tipo_movimiento,
        concepto: r.concepto?.toString().trim() || undefined,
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
            {presupuesto?.nombre ?? "Orden de cambio"}
            {presupuesto && (
              <Badge className="ml-2" variant="outline">
                {presupuesto.estatus}
              </Badge>
            )}
          </SheetTitle>
          <SheetDescription>
            Modifica, agrega o elimina conceptos contra el vigente del destajo.
          </SheetDescription>
        </SheetHeader>

        {isLoading || vigQ.isLoading ? (
          <p className="text-sm text-muted-foreground mt-6">Cargando…</p>
        ) : (
          <div className="mt-6 space-y-4">
            <div className="flex items-center gap-2 flex-wrap">
              <Button size="sm" variant="outline" onClick={() => setShowVigente(true)}>
                <Eye className="size-4 mr-1" /> Ver vigente
              </Button>
              {editable && (
                <Button size="sm" variant="ghost" onClick={addRow}>
                  <Plus className="size-4 mr-1" /> Agregar movimiento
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
                    <CheckCircle2 className="size-3" />Δ {formatMXN(calc.montoDelta)}
                  </Badge>
                )}
              </div>
            </div>

            <Card className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="text-left p-2 w-24">Clave</th>
                    <th className="text-left p-2 w-32">Movimiento</th>
                    <th className="text-left p-2">Concepto</th>
                    <th className="text-left p-2 w-20">Unidad</th>
                    <th
                      className="text-right p-2 w-24"
                      title="Cantidad ya estimada, incluida la semana actual"
                    >
                      Estimado
                    </th>
                    <th className="text-right p-2 w-24">Cantidad</th>
                    <th className="text-right p-2 w-24">PU</th>
                    <th className="w-10"></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, index) => {
                    const claveTrim = r.clave.trim();
                    const errs = erroresPorClave.get(claveTrim) ?? [];
                    const esPadre = claveTrim !== "" && clavesPadre.has(claveTrim);
                    const estimado = acumuladoEstimado[claveTrim] ?? 0;
                    const celdaEstimado = (
                      <td className="p-2 text-right tabular-nums">
                        {estimado > 0 ? (
                          <span className="font-medium text-destructive">
                            {estimado.toLocaleString("es-MX", { maximumFractionDigits: 2 })}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                    );
                    const bloqueaCampos = esPadre || r.tipo_movimiento === "eliminacion";
                    return (
                      <tr
                        key={r._id}
                        className={`border-t border-border ${
                          errs.length
                            ? "bg-destructive/5"
                            : esPadre
                              ? "bg-accent/40 font-medium"
                              : ""
                        }`}
                      >
                        <td className="p-1">
                          <Input
                            aria-label={`Clave, renglón ${index + 1}`}
                            value={r.clave}
                            disabled={!editable}
                            onChange={(e) => updateRow(r._id, { clave: e.target.value })}
                            className="h-8"
                          />
                        </td>
                        <td className="p-1">
                          <Select
                            value={r.tipo_movimiento}
                            disabled={!editable}
                            onValueChange={(v) =>
                              updateRow(r._id, {
                                tipo_movimiento: v as OCInput["tipo_movimiento"],
                              })
                            }
                          >
                            <SelectTrigger aria-label={`Tipo de movimiento, renglón ${index + 1}`} className="h-8">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="modificacion">Modificar</SelectItem>
                              <SelectItem value="adicion">Adición</SelectItem>
                              <SelectItem value="eliminacion">Eliminar</SelectItem>
                            </SelectContent>
                          </Select>
                        </td>
                        <td className="p-1">
                          <Input
                            aria-label={`Concepto, renglón ${index + 1}`}
                            value={r.concepto ?? ""}
                            disabled={!editable || r.tipo_movimiento !== "adicion"}
                            onChange={(e) => updateRow(r._id, { concepto: e.target.value })}
                            placeholder="(solo para adición)"
                            className="h-8"
                          />
                          {errs.length > 0 && (
                            <p className="text-xs text-destructive mt-1">{errs.join(" · ")}</p>
                          )}
                        </td>
                        {bloqueaCampos ? (
                          <>
                            <td className="p-2 text-center text-muted-foreground">—</td>
                            {celdaEstimado}
                            <td className="p-2 text-center text-muted-foreground">—</td>
                            <td className="p-2 text-center text-muted-foreground">—</td>
                          </>
                        ) : (
                          <>
                            <td className="p-1">
                              <Input
                                aria-label={`Unidad, renglón ${index + 1}`}
                                value={r.unidad ?? ""}
                                disabled={!editable}
                                onChange={(e) => updateRow(r._id, { unidad: e.target.value })}
                                className="h-8"
                              />
                            </td>
                            {celdaEstimado}
                            <td className="p-1">
                              <Input
                                aria-label={`Cantidad, renglón ${index + 1}`}
                                type="number"
                                value={r.cantidad ?? ""}
                                aria-invalid={errs.length > 0 || undefined}
                                disabled={!editable}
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
                                type="number"
                                value={r.precio_unitario ?? ""}
                                disabled={!editable}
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
                        <td className="p-1 text-right">
                          {editable && (
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8"
                              aria-label="Quitar renglón"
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
        <VigenteViewerDialog
          open={showVigente}
          onClose={() => setShowVigente(false)}
          vigente={vigente}
          title="Vigente del destajo"
        />
      </SheetContent>
    </Sheet>
  );
}
