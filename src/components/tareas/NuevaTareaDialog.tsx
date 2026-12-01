"use client";

import { useId, useState } from "react";
import { useServerFn } from "@/lib/server-fn/client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/lib/toast";
import { prioridadesTarea } from "@/lib/tareas";
import {
  crearTarea,
  editarTarea,
  listResponsablesTarea,
  type Tarea,
} from "@/lib/api-client/tareas.functions";
import { refrescarTareas } from "./refrescarTareas";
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
}

export function NuevaTareaDialog({ obraId, open, onOpenChange, defaultAsignado, tarea }: Props) {
  const fieldId = useId();
  const qc = useQueryClient();
  const fetchUsers = useServerFn(listResponsablesTarea);
  const crear = useServerFn(crearTarea);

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
  const [fechaLimite, setFechaLimite] = useState(tarea?.fecha_limite ?? "");
  const [prioridad, setPrioridad] = useState<Tarea["prioridad"]>(tarea?.prioridad ?? null);
  const elegible = users?.some((u) => u.id === asignado);

  const m = useMutation({
    mutationFn: () => {
      const data = {
        obraId,
        titulo: titulo.trim(),
        descripcion: descripcion.trim() || null,
        asignado_a: asignado,
        fecha_limite: fechaLimite || null,
        prioridad,
      };
      return tarea
        ? editarTarea({ data: { ...data, id: tarea.id, version: tarea.updated_at } })
        : crear({ data });
    },
    onSuccess: () => {
      toast.success(tarea ? "Cambios guardados" : "Tarea creada");
      refrescarTareas(qc, obraId);
      setTitulo("");
      setDescripcion("");
      setFechaLimite("");
      setPrioridad(null);
      setAsignado(defaultAsignado ?? "");
      onOpenChange(false);
    },
    onError: (e) => {
      refrescarTareas(qc, obraId);
      toast.error(e.message);
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="!h-auto !max-w-lg">
        <DialogHeader>
          <DialogTitle>{tarea ? "Editar tarea" : "Nueva tarea"}</DialogTitle>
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
            <Label htmlFor={`${fieldId}-prioridad`}>Prioridad</Label>
            <Select
              value={prioridad ?? "ninguna"}
              onValueChange={(valor) =>
                setPrioridad(prioridadesTarea.find((p) => p === valor) ?? null)
              }
            >
              <SelectTrigger id={`${fieldId}-prioridad`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ninguna">Sin prioridad</SelectItem>
                {prioridadesTarea.map((p) => (
                  <SelectItem key={p} value={p}>
                    {p}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor={`${fieldId}-fecha`}>Fecha límite</Label>
            <Input
              id={`${fieldId}-fecha`}
              type="date"
              value={fechaLimite}
              onChange={(e) => setFechaLimite(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={() => m.mutate()} disabled={!titulo.trim() || !elegible || m.isPending}>
            {m.isPending ? "Guardando…" : tarea ? "Guardar cambios" : "Crear tarea"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
