"use client";

import { useEffect, useId, useState } from "react";
import { useServerFn } from "@/lib/server-fn/client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/lib/toast";
import { diasSemanaTarea, prioridadesTarea, valorFechaHora } from "@/lib/tareas";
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
  padreIdInicial?: string;
  tareasPrincipales?: Tarea[];
}

export function NuevaTareaDialog({
  obraId,
  open,
  onOpenChange,
  defaultAsignado,
  tarea,
  padreIdInicial,
  tareasPrincipales = [],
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
  const [padreId, setPadreId] = useState(tarea?.padre_id ?? padreIdInicial ?? "");
  const esSubtarea = Boolean(padreId);
  const [fechaLimite, setFechaLimite] = useState(valorFechaHora(tarea?.fecha_limite ?? null));
  const [prioridad, setPrioridad] = useState<Tarea["prioridad"]>(tarea?.prioridad ?? null);
  const [requiereEvidencia, setRequiereEvidencia] = useState(tarea?.requiere_evidencia ?? false);
  const [esRecurrente, setEsRecurrente] = useState(tarea?.es_recurrente ?? false);
  const [recurrenciaDia, setRecurrenciaDia] = useState<number | null>(
    tarea?.recurrencia_dia ?? null,
  );
  const [recurrenciaHora, setRecurrenciaHora] = useState(
    tarea?.recurrencia_hora ? tarea.recurrencia_hora.slice(0, 5) : "",
  );
  const [archivos, setArchivos] = useState<File[]>([]);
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
      if (esRecurrente && (recurrenciaDia === null || !recurrenciaHora)) {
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
        es_recurrente: esSubtarea ? false : esRecurrente,
        recurrencia_dia: esSubtarea || !esRecurrente ? null : recurrenciaDia,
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
      setFechaLimite("");
      setPrioridad(null);
      setRequiereEvidencia(false);
      setEsRecurrente(false);
      setRecurrenciaDia(null);
      setRecurrenciaHora("");
      setAsignado(defaultAsignado ?? "");
      setPadreId(padreIdInicial ?? "");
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
          {!tarea && tareasPrincipales.length > 0 && (
            <div>
              <Label htmlFor={`${fieldId}-padre`}>Tarea principal (opcional)</Label>
              <Select
                value={padreId || "ninguna"}
                onValueChange={(valor) => {
                  const elegido = valor === "ninguna" ? "" : valor;
                  setPadreId(elegido);
                  if (elegido) setEsRecurrente(false);
                }}
              >
                <SelectTrigger id={`${fieldId}-padre`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ninguna">Ninguna: crear tarea principal</SelectItem>
                  {tareasPrincipales.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.titulo}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Si eliges una tarea principal, esta se creará como subtarea.
              </p>
            </div>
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
                  Tarea recurrente (se repite semanalmente)
                </Label>
              </div>
              {esRecurrente && (
                <div className="grid grid-cols-2 gap-3 rounded-md border p-3">
                  <div>
                    <Label htmlFor={`${fieldId}-rec-dia`}>Día de repetición *</Label>
                    <Select
                      value={recurrenciaDia !== null ? String(recurrenciaDia) : undefined}
                      onValueChange={(v) => setRecurrenciaDia(Number(v))}
                    >
                      <SelectTrigger id={`${fieldId}-rec-dia`}>
                        <SelectValue placeholder="Selecciona un día" />
                      </SelectTrigger>
                      <SelectContent>
                        {diasSemanaTarea.map((d) => (
                          <SelectItem key={d.value} value={String(d.value)}>
                            {d.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor={`${fieldId}-rec-hora`}>Hora *</Label>
                    <Input
                      id={`${fieldId}-rec-hora`}
                      type="time"
                      value={recurrenciaHora}
                      onChange={(e) => setRecurrenciaHora(e.target.value)}
                    />
                  </div>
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
              (esRecurrente && (recurrenciaDia === null || !recurrenciaHora)) ||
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
