"use client";

import { useEffect, useId, useState } from "react";
import { useServerFn } from "@/lib/server-fn/client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/lib/toast";
import {
  diasMesTarea,
  diasSemanaTarea,
  etiquetasFrecuenciaTarea,
  frecuenciasTarea,
  prioridadesTarea,
  tiposEvidenciaTarea,
  valorFechaHora,
  fechaPorDefectoTarea,
  type FrecuenciaTarea,
  type TipoEvidenciaTarea,
} from "@/lib/tareas";
import { useAuthStore } from "@/stores/auth";
import {
  crearTarea,
  editarTarea,
  getFechaFinObra,
  listResponsablesTarea,
  type Tarea,
} from "@/lib/api-client/tareas.functions";
import { refrescarTareas } from "./refrescarTareas";
import { SelectorArchivosTarea } from "./SelectorArchivosTarea";
import { subirAdjuntoTarea } from "./adjuntos";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface Props {
  obraId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultAsignado?: string;
  tarea?: Tarea;
  /** Las subtareas solo se crean desde el detalle de su tarea principal. */
  padreIdInicial?: string;
  padreTitulo?: string;
}

export function NuevaTareaDialog({
  obraId,
  open,
  onOpenChange,
  defaultAsignado,
  tarea,
  padreIdInicial,
  padreTitulo,
}: Props) {
  const fieldId = useId();
  const qc = useQueryClient();
  const companyId = useAuthStore((s) => s.profile?.company_id ?? null);
  const fetchUsers = useServerFn(listResponsablesTarea);
  const fetchFechaFinObra = useServerFn(getFechaFinObra);
  const crear = useServerFn(crearTarea);

  const { data: fechaFinObra } = useQuery({
    queryKey: ["obra-fecha-fin", obraId],
    queryFn: () => fetchFechaFinObra({ data: { obraId } }),
    enabled: open,
  });

  const {
    data: users,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["responsables-tarea", obraId],
    queryFn: () => fetchUsers({ data: { obraId } }),
    enabled: open,
  });

  const [titulo, setTitulo] = useState(tarea?.titulo ?? "");
  const [descripcion, setDescripcion] = useState(tarea?.descripcion ?? "");
  const [asignado, setAsignado] = useState(tarea?.asignado_a ?? defaultAsignado ?? "");
  const padreId = tarea?.padre_id ?? padreIdInicial ?? "";
  const esSubtarea = Boolean(padreId);
  const [fechaLimite, setFechaLimite] = useState(
    tarea ? valorFechaHora(tarea.fecha_limite) : fechaPorDefectoTarea(),
  );
  // Cada vez que se abre para crear, la fecha vuelve al mediodía de hoy: el
  // diálogo del panel de la obra queda montado y su valor inicial envejece.
  useEffect(() => {
    if (open && !tarea) setFechaLimite(fechaPorDefectoTarea());
  }, [open, tarea]);
  const [prioridad, setPrioridad] = useState<Tarea["prioridad"]>(tarea?.prioridad ?? null);
  const [requiereEvidencia, setRequiereEvidencia] = useState(tarea?.requiere_evidencia ?? false);
  const [tiposEvidencia, setTiposEvidencia] = useState<TipoEvidenciaTarea[]>(
    tarea?.evidencia_tipos ?? [],
  );
  const [esRecurrente, setEsRecurrente] = useState(tarea?.es_recurrente ?? false);
  const [frecuencia, setFrecuencia] = useState<FrecuenciaTarea>(
    tarea?.recurrencia_frecuencia ?? "semanal",
  );
  const [recurrenciaDia, setRecurrenciaDia] = useState<number | null>(
    tarea?.recurrencia_dia ?? null,
  );
  const [recurrenciaHora, setRecurrenciaHora] = useState(
    tarea?.recurrencia_hora ? tarea.recurrencia_hora.slice(0, 5) : "",
  );
  const [archivos, setArchivos] = useState<File[]>([]);
  // Diaria solo pide la hora; semanal pide el día de la semana y mensual el del mes.
  const faltaRecurrencia =
    esRecurrente && ((frecuencia !== "diaria" && recurrenciaDia === null) || !recurrenciaHora);
  const elegible = users?.some((u) => u.id === asignado);
  // Al crear, solo se permiten fechas futuras. Al editar se conserva la que ya
  // tenía la tarea aunque haya vencido.
  const minFecha = tarea ? undefined : valorFechaHora(new Date(Date.now() + 60_000).toISOString());

  useEffect(() => {
    if (esRecurrente && !fechaLimite && fechaFinObra) {
      setFechaLimite(
        fechaFinObra.includes("T")
          ? valorFechaHora(fechaFinObra)
          : `${fechaFinObra.slice(0, 10)}T23:59`,
      );
    }
  }, [esRecurrente, fechaFinObra, fechaLimite]);

  function limpiarArchivos() {
    setArchivos([]);
  }

  const m = useMutation({
    mutationFn: async () => {
      if (!fechaLimite) throw new Error("Selecciona la fecha y hora límite");
      if (!tarea && new Date(fechaLimite).getTime() <= Date.now()) {
        throw new Error("La fecha y hora límite deben ser futuras");
      }
      if (!prioridad) throw new Error("Selecciona una prioridad");
      if (faltaRecurrencia) {
        throw new Error("Selecciona el día y la hora para la tarea recurrente");
      }
      const data = {
        obraId,
        titulo: titulo.trim(),
        descripcion: descripcion.trim() || null,
        asignado_a: asignado,
        fecha_limite: new Date(fechaLimite).toISOString(),
        prioridad,
        padre_id: esSubtarea ? padreId : null,
        requiere_evidencia: requiereEvidencia,
        evidencia_tipos: requiereEvidencia ? tiposEvidencia : [],
        es_recurrente: esSubtarea ? false : esRecurrente,
        recurrencia_frecuencia: esSubtarea || !esRecurrente ? null : frecuencia,
        recurrencia_dia:
          esSubtarea || !esRecurrente || frecuencia === "diaria" ? null : recurrenciaDia,
        recurrencia_hora: esSubtarea || !esRecurrente ? null : recurrenciaHora,
      };
      const guardada = tarea
        ? await editarTarea({ data: { ...data, id: tarea.id, version: tarea.updated_at } })
        : await crear({ data });
      const empresa = tarea?.company_id ?? companyId;
      const fallidos: string[] = [];
      for (const archivo of archivos) {
        if (!empresa) {
          fallidos.push(archivo.name);
          continue;
        }
        try {
          await subirAdjuntoTarea({ archivo, companyId: empresa, tareaId: guardada.id });
        } catch {
          fallidos.push(archivo.name);
        }
      }
      return { id: guardada.id, fallidos };
    },
    onSuccess: ({ id, fallidos }) => {
      toast.success(tarea ? "Cambios guardados" : esSubtarea ? "Subtarea creada" : "Tarea creada");
      if (fallidos.length) toast.error(`No se pudieron subir: ${fallidos.join(", ")}`);
      qc.invalidateQueries({ queryKey: ["adjuntos-tarea", id] });
      refrescarTareas(qc, obraId);
      setTitulo("");
      setDescripcion("");
      setFechaLimite(fechaPorDefectoTarea());
      setPrioridad(null);
      setRequiereEvidencia(false);
      setTiposEvidencia([]);
      setEsRecurrente(false);
      setFrecuencia("semanal");
      setRecurrenciaDia(null);
      setRecurrenciaHora("");
      setAsignado(defaultAsignado ?? "");
      limpiarArchivos();
      onOpenChange(false);
    },
    onError: (e) => {
      refrescarTareas(qc, obraId);
      toast.error(e.message);
    },
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(abierto) => {
        if (!abierto) limpiarArchivos();
        onOpenChange(abierto);
      }}
    >
      <DialogContent className="!h-auto !max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {tarea
              ? tarea.padre_id
                ? "Editar subtarea"
                : "Editar tarea"
              : esSubtarea
                ? "Nueva subtarea"
                : "Nueva tarea"}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label htmlFor={`${fieldId}-titulo`}>Título *</Label>
            <Input
              id={`${fieldId}-titulo`}
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              maxLength={255}
            />
          </div>
          <div>
            <Label htmlFor={`${fieldId}-descripcion`}>Descripción</Label>
            <Textarea
              id={`${fieldId}-descripcion`}
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              rows={3}
              maxLength={2000}
            />
          </div>
          {!tarea && padreIdInicial && (
            <p className="text-xs text-muted-foreground">
              Se creará como subtarea de «{padreTitulo ?? "la tarea principal"}».
            </p>
          )}
          {tarea?.padre_id && (
            <p className="text-xs text-muted-foreground">
              Esta tarea es una subtarea de una tarea principal.
            </p>
          )}
          <div>
            <Label htmlFor={`${fieldId}-asignado`}>Asignar a *</Label>
            <Select value={elegible ? asignado : ""} onValueChange={setAsignado}>
              <SelectTrigger id={`${fieldId}-asignado`}>
                <SelectValue
                  placeholder={isLoading ? "Cargando responsables…" : "Selecciona un responsable"}
                />
              </SelectTrigger>
              <SelectContent>
                {(users ?? []).map((u) => (
                  <SelectItem key={u.id} value={u.id}>
                    {u.nombre} · {u.roles}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {isError && <p role="alert">No se pudieron cargar los responsables.</p>}
            {users && !users.length && <p>No hay responsables con acceso a Tareas en esta obra.</p>}
            {tarea && users && !elegible && (
              <p>Selecciona a una persona con acceso vigente a la obra.</p>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor={`${fieldId}-prioridad`}>Prioridad *</Label>
              <Select
                value={prioridad ?? undefined}
                onValueChange={(valor) =>
                  setPrioridad(prioridadesTarea.find((p) => p === valor) ?? null)
                }
              >
                <SelectTrigger id={`${fieldId}-prioridad`}>
                  <SelectValue placeholder="Selecciona una prioridad" />
                </SelectTrigger>
                <SelectContent>
                  {prioridadesTarea.map((p) => (
                    <SelectItem key={p} value={p}>
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor={`${fieldId}-fecha`}>Fecha y hora límite *</Label>
              <Input
                id={`${fieldId}-fecha`}
                type="datetime-local"
                value={fechaLimite}
                min={minFecha}
                onChange={(e) => setFechaLimite(e.target.value)}
              />
            </div>
          </div>
          {!esSubtarea && (
            <>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id={`${fieldId}-recurrente`}
                  checked={esRecurrente}
                  onCheckedChange={(checked) => {
                    const activo = checked === true;
                    setEsRecurrente(activo);
                    if (activo && fechaFinObra) {
                      setFechaLimite(
                        fechaFinObra.includes("T")
                          ? valorFechaHora(fechaFinObra)
                          : `${fechaFinObra.slice(0, 10)}T23:59`,
                      );
                    }
                  }}
                />
                <Label htmlFor={`${fieldId}-recurrente`} className="cursor-pointer font-normal">
                  Tarea recurrente
                </Label>
              </div>
              {esRecurrente && (
                <div className="grid gap-3 rounded-md border p-3 sm:grid-cols-3">
                  <div>
                    <Label htmlFor={`${fieldId}-rec-frecuencia`}>Se repite *</Label>
                    <Select
                      value={frecuencia}
                      onValueChange={(v) => {
                        const elegida = frecuenciasTarea.find((f) => f === v);
                        if (!elegida || elegida === frecuencia) return;
                        setFrecuencia(elegida);
                        // El día cambia de significado entre semana y mes.
                        setRecurrenciaDia(null);
                      }}
                    >
                      <SelectTrigger id={`${fieldId}-rec-frecuencia`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {frecuenciasTarea.map((f) => (
                          <SelectItem key={f} value={f}>
                            {etiquetasFrecuenciaTarea[f]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {frecuencia !== "diaria" && (
                    <div>
                      <Label htmlFor={`${fieldId}-rec-dia`}>
                        {frecuencia === "mensual" ? "Día del mes *" : "Día de repetición *"}
                      </Label>
                      <Select
                        value={recurrenciaDia !== null ? String(recurrenciaDia) : ""}
                        onValueChange={(v) => setRecurrenciaDia(Number(v))}
                      >
                        <SelectTrigger id={`${fieldId}-rec-dia`}>
                          <SelectValue placeholder="Selecciona un día" />
                        </SelectTrigger>
                        <SelectContent>
                          {frecuencia === "mensual"
                            ? diasMesTarea.map((d) => (
                                <SelectItem key={d} value={String(d)}>
                                  {d}
                                </SelectItem>
                              ))
                            : diasSemanaTarea.map((d) => (
                                <SelectItem key={d.value} value={String(d.value)}>
                                  {d.label}
                                </SelectItem>
                              ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  <div>
                    <Label htmlFor={`${fieldId}-rec-hora`}>Hora *</Label>
                    <Input
                      id={`${fieldId}-rec-hora`}
                      type="time"
                      value={recurrenciaHora}
                      onChange={(e) => setRecurrenciaHora(e.target.value)}
                    />
                  </div>
                  {frecuencia === "mensual" && (recurrenciaDia ?? 0) > 28 && (
                    <p className="text-xs text-muted-foreground sm:col-span-3">
                      En los meses que no tengan ese día, la tarea vencerá el último día del mes.
                    </p>
                  )}
                </div>
              )}
            </>
          )}
          <div className="flex items-center space-x-2">
            <Checkbox
              id={`${fieldId}-evidencia`}
              checked={requiereEvidencia}
              onCheckedChange={(checked) => setRequiereEvidencia(checked === true)}
            />
            <Label htmlFor={`${fieldId}-evidencia`} className="cursor-pointer font-normal">
              Requiere archivo de evidencia para completarse
            </Label>
          </div>
          {requiereEvidencia && (
            <fieldset className="space-y-2 rounded-md border p-3">
              <legend className="px-1 text-sm font-medium">Archivos que debe subir</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {tiposEvidenciaTarea.map((t) => (
                  <div key={t.id} className="flex items-center space-x-2">
                    <Checkbox
                      id={`${fieldId}-evidencia-${t.id}`}
                      checked={tiposEvidencia.includes(t.id)}
                      onCheckedChange={(checked) =>
                        setTiposEvidencia((actuales) =>
                          checked === true
                            ? [...actuales, t.id]
                            : actuales.filter((id) => id !== t.id),
                        )
                      }
                    />
                    <Label
                      htmlFor={`${fieldId}-evidencia-${t.id}`}
                      className="cursor-pointer font-normal"
                      title={t.extensiones.join(", ")}
                    >
                      {t.label}
                    </Label>
                  </div>
                ))}
              </div>
            </fieldset>
          )}
          <SelectorArchivosTarea archivos={archivos} onCambio={setArchivos} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            onClick={() => m.mutate()}
            disabled={
              !titulo.trim() ||
              !elegible ||
              !fechaLimite ||
              !prioridad ||
              faltaRecurrencia ||
              m.isPending
            }
          >
            {m.isPending ? "Guardando…" : tarea ? "Guardar cambios" : "Crear tarea"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
