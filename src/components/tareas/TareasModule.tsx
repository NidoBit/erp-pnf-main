"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import {
  listTareasObra,
  listTareasAdministracion,
  actualizarTareaEstatus,
  type Tarea,
} from "@/lib/api-client/tareas.functions";
import { abierta, estatusTarea, fechaTarea, vencimientoTarea } from "@/lib/tareas";
import { toast } from "@/lib/toast";
import { useAuthStore, useEffectiveIsDirector } from "@/stores/auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DetalleTarea } from "./DetalleTarea";
import { NuevaTareaDialog } from "./NuevaTareaDialog";
import { refrescarTareas } from "./refrescarTareas";

const sello = {
  pendiente: "bg-slate-100 text-slate-800",
  en_progreso: "bg-blue-100 text-blue-800",
  completada: "bg-green-100 text-green-800",
  cancelada: "bg-rose-100 text-rose-800",
};

function Filtro({
  nombre,
  valor,
  cambiar,
  opciones,
}: {
  nombre: string;
  valor: string;
  cambiar: (value: string) => void;
  opciones: [string, string][];
}) {
  return (
    <Select value={valor} onValueChange={cambiar}>
      <SelectTrigger aria-label={nombre} className="w-full sm:w-48">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {opciones.map(([id, label]) => (
          <SelectItem key={id} value={id}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function TareasModule({ obraId }: { obraId?: string }) {
  const userId = useAuthStore((s) => s.userId);
  const director = useEffectiveIsDirector();
  const soloAbiertas = !obraId && !director;
  const qc = useQueryClient();
  const [estatus, setEstatus] = useState("todos");
  const [asignado, setAsignado] = useState("todos");
  const [obra, setObra] = useState("todas");
  const [fechaElegida, setFecha] = useState<string>();
  const fecha = fechaElegida ?? (soloAbiertas ? "urgentes" : "todas");
  const [detalleId, setDetalleId] = useState<string | null>(null);
  const [formulario, setFormulario] = useState<Tarea | "nueva" | null>(null);
  const lista = useQuery({
    queryKey: obraId
      ? ["tareas-obra", obraId, userId, director]
      : ["tareas-administracion", userId, director],
    queryFn: () => (obraId ? listTareasObra({ data: { obraId } }) : listTareasAdministracion()),
    refetchOnWindowFocus: true,
    refetchInterval: 30_000,
  });
  const completar = useMutation({
    mutationFn: (t: Tarea) =>
      actualizarTareaEstatus({
        data: {
          id: t.id,
          version: t.updated_at,
          estatus: t.estatus === "completada" ? "pendiente" : "completada",
        },
      }),
    onError: (e) => toast.error(e.message),
    onSettled: (_data, _err, t) => refrescarTareas(qc, t.obra_id),
  });
  const tareas = lista.data ?? [];
  const detalle = tareas.find((t) => t.id === detalleId);
  const obras = new Map(tareas.map((t) => [t.obra_id, t.obra_nombre ?? "Obra"]));
  const personas = new Map(tareas.map((t) => [t.asignado_a, t.asignado_nombre ?? "Sin nombre"]));
  const visibles = tareas.filter((t) => {
    if (obra !== "todas" && obra !== t.obra_id) return false;
    if (estatus !== "todos" && t.estatus !== estatus) return false;
    if (
      director &&
      asignado !== "todos" &&
      t.asignado_a !== (asignado === "mias" ? userId : asignado)
    )
      return false;
    if (fecha === "todas") return true;
    const vence = vencimientoTarea(t.fecha_limite);
    if (fecha === "Sin fecha") return vence === fecha;
    return (
      abierta(t.estatus) &&
      (fecha === "urgentes" ? ["Vencida", "Vence hoy", "Próxima"].includes(vence) : vence === fecha)
    );
  });
  return (
    <div className="space-y-4">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {director ? "Tareas" : "Mis tareas"}
          </h1>
        </div>
        {obraId && (
          <Button onClick={() => setFormulario("nueva")}>
            <Plus />
            Nueva tarea
          </Button>
        )}
      </header>
      <Card className="p-3 sm:p-4">
        <div className="mb-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {!obraId && (
            <Filtro
              nombre="Obra"
              valor={obra}
              cambiar={setObra}
              opciones={[["todas", "Todas las obras"], ...obras]}
            />
          )}
          <Filtro
            nombre="Estatus"
            valor={estatus}
            cambiar={setEstatus}
            opciones={[
              ["todos", "Todos los estatus"],
              ...Object.entries(estatusTarea).filter(
                ([id]) => !soloAbiertas || id === "pendiente" || id === "en_progreso",
              ),
            ]}
          />
          {director && (
            <Filtro
              nombre="Responsable"
              valor={asignado}
              cambiar={setAsignado}
              opciones={[["todos", "Todos los asignados"], ["mias", "Solo mías"], ...personas]}
            />
          )}
          <Filtro
            nombre="Vencimiento"
            valor={fecha}
            cambiar={setFecha}
            opciones={[
              ["todas", "Cualquier fecha"],
              ["urgentes", "Vencidas y próximas"],
              ["Vencida", "Vencidas"],
              ["Vence hoy", "Vencen hoy"],
              ["Próxima", "Próximos 3 días"],
              ["Sin fecha", "Sin fecha"],
            ]}
          />
        </div>
        {lista.isPending ? (
          <p>Cargando tareas…</p>
        ) : lista.isError ? (
          <p role="alert">
            {lista.error.message}{" "}
            <Button variant="link" onClick={() => lista.refetch()}>
              Reintentar
            </Button>
          </p>
        ) : !visibles.length ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Sin tareas que mostrar con estos filtros.
          </p>
        ) : (
          <Table>
            <TableHeader className="sticky top-0 z-20 bg-muted">
              <TableRow>
                {obraId && (
                  <TableHead className="w-10">
                    <span className="sr-only">Completar</span>
                  </TableHead>
                )}
                <TableHead>Tarea</TableHead>
                {!obraId && <TableHead>Obra</TableHead>}
                <TableHead className="hidden md:table-cell">Responsable</TableHead>
                <TableHead className="hidden sm:table-cell">Fecha límite</TableHead>
                <TableHead scope="col">Prioridad</TableHead>
                <TableHead>Estatus</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibles.map((t) => {
                const vence = abierta(t.estatus) ? vencimientoTarea(t.fecha_limite) : null;
                const etiqueta =
                  vence && ["Vencida", "Vence hoy", "Próxima"].includes(vence) ? vence : null;
                const plazo = (
                  <span className="tabular-nums">
                    {fechaTarea(t.fecha_limite)}{" "}
                    {etiqueta && (
                      <strong
                        className={vence === "Vencida" ? "text-destructive" : "text-amber-800"}
                      >
                        {etiqueta}
                      </strong>
                    )}
                  </span>
                );
                return (
                  <TableRow key={t.id}>
                    {obraId && (
                      <TableCell>
                        <Checkbox
                          aria-label={`${t.estatus === "completada" ? "Reabrir" : "Completar"} ${t.titulo}`}
                          checked={t.estatus === "completada"}
                          disabled={completar.isPending || t.estatus === "cancelada"}
                          onCheckedChange={() => completar.mutate(t)}
                        />
                      </TableCell>
                    )}
                    <TableCell className="whitespace-normal">
                      <button
                        className={`text-left font-medium underline-offset-2 hover:underline focus-visible:underline ${t.estatus === "completada" ? "line-through text-muted-foreground" : ""}`}
                        onClick={() => setDetalleId(t.id)}
                      >
                        {t.titulo}
                      </button>
                      {t.descripcion && (
                        <p className="line-clamp-2 text-xs text-muted-foreground">
                          {t.descripcion}
                        </p>
                      )}
                      <p className="text-xs md:hidden">{t.asignado_nombre}</p>
                      <p className="text-xs sm:hidden">{plazo}</p>
                    </TableCell>
                    {!obraId && (
                      <TableCell className="whitespace-normal">{t.obra_nombre}</TableCell>
                    )}
                    <TableCell className="hidden md:table-cell">
                      {t.asignado_nombre ?? "—"}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">{plazo}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      {t.prioridad ?? "Sin prioridad"}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={`border-transparent ${sello[t.estatus]}`}>
                        {estatusTarea[t.estatus]}
                      </Badge>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Card>
      {detalle && (
        <DetalleTarea
          tarea={detalle}
          cerrar={() => setDetalleId(null)}
          soloConsulta={!obraId}
          editar={() => {
            setFormulario(detalle);
            setDetalleId(null);
          }}
        />
      )}
      {obraId &&
        formulario &&
        (formulario === "nueva" || tareas.some((t) => t.id === formulario.id)) && (
          <NuevaTareaDialog
            obraId={obraId}
            open
            onOpenChange={(open) => {
              if (!open) setFormulario(null);
            }}
            tarea={formulario === "nueva" ? undefined : formulario}
            defaultAsignado={userId ?? undefined}
          />
        )}
    </div>
  );
}
