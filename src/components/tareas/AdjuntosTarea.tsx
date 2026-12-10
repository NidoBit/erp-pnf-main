"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@/lib/server-fn/client";
import { Check, Circle, Download, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import { useConfirm } from "@/hooks/useConfirm";
import { useEffectiveIsDirector, useAuthStore } from "@/stores/auth";
import { eliminarAdjuntoTarea, listAdjuntosTarea } from "@/lib/api-client/tareas.functions";
import { formatDateTime } from "@/lib/format";
import {
  tamanoArchivo,
  tipoEvidenciaDeArchivo,
  tiposEvidenciaTarea,
  type TipoEvidenciaTarea,
} from "@/lib/tareas";
import { SelectorArchivosTarea } from "./SelectorArchivosTarea";
import { descargarAdjuntoTarea, subirAdjuntoTarea } from "./adjuntos";

export function AdjuntosTarea({
  tareaId,
  companyId,
  editable,
  tiposRequeridos = [],
}: {
  tareaId: string;
  companyId: string;
  editable: boolean;
  /** Tipos de archivo que pidió quien creó la tarea para poder completarla. */
  tiposRequeridos?: readonly TipoEvidenciaTarea[];
}) {
  const qc = useQueryClient();
  const confirmar = useConfirm();
  const userId = useAuthStore((s) => s.userId);
  const director = useEffectiveIsDirector();
  const listar = useServerFn(listAdjuntosTarea);
  const eliminar = useServerFn(eliminarAdjuntoTarea);
  const [archivos, setArchivos] = useState<File[]>([]);
  const lista = useQuery({
    queryKey: ["adjuntos-tarea", tareaId],
    queryFn: () => listar({ data: { id: tareaId } }),
  });

  function invalidar() {
    qc.invalidateQueries({ queryKey: ["adjuntos-tarea", tareaId] });
  }

  const subir = useMutation({
    mutationFn: async (pendientes: File[]) => {
      const fallidos: string[] = [];
      for (const archivo of pendientes) {
        try {
          await subirAdjuntoTarea({ archivo, companyId, tareaId });
        } catch {
          fallidos.push(archivo.name);
        }
      }
      return fallidos;
    },
    onSuccess: (fallidos) => {
      if (fallidos.length) toast.error(`No se pudieron subir: ${fallidos.join(", ")}`);
      else toast.success("Archivos adjuntos");
      setArchivos([]);
      invalidar();
    },
  });

  const borrar = useMutation({
    mutationFn: (id: string) => eliminar({ data: { id } }),
    onSuccess: () => {
      toast.success("Adjunto eliminado");
      invalidar();
    },
    onError: (e) => toast.error(e.message),
  });

  async function quitar(id: string, nombre: string) {
    if (
      await confirmar({
        title: "¿Eliminar el adjunto?",
        description: `Se eliminará «${nombre}» de esta tarea. Esta acción es permanente.`,
        confirmLabel: "Eliminar adjunto",
        cancelLabel: "Conservar adjunto",
        destructive: true,
      })
    )
      borrar.mutate(id);
  }

  async function descargar(adjunto: NonNullable<typeof lista.data>[number]) {
    try {
      await descargarAdjuntoTarea(adjunto);
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  const subidos = new Set((lista.data ?? []).map((a) => tipoEvidenciaDeArchivo(a.nombre)));
  const requeridos = tiposEvidenciaTarea.filter((t) => tiposRequeridos.includes(t.id));

  return (
    <div className="space-y-3">
      {requeridos.length > 0 && (
        <div className="rounded-md border p-3 text-sm">
          <p className="font-medium">Archivos de evidencia requeridos</p>
          <ul className="mt-1 grid grid-cols-2 gap-1 sm:grid-cols-3">
            {requeridos.map((t) => {
              const listo = subidos.has(t.id);
              return (
                <li key={t.id} className="flex items-center gap-1.5">
                  {listo ? (
                    <Check className="size-4 text-emerald-700" aria-hidden />
                  ) : (
                    <Circle className="size-4 text-muted-foreground" aria-hidden />
                  )}
                  <span title={t.extensiones.join(", ")}>{t.label}</span>
                  <span className="sr-only">{listo ? "(adjuntado)" : "(pendiente)"}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {lista.isLoading ? (
        <p className="text-sm">Cargando adjuntos…</p>
      ) : lista.isError ? (
        <p role="alert" className="text-sm">
          {lista.error.message}
        </p>
      ) : !lista.data?.length ? (
        <p className="text-sm text-muted-foreground">Sin archivos adjuntos.</p>
      ) : (
        <ul className="divide-y">
          {lista.data.map((adjunto) => (
            <li key={adjunto.id} className="flex items-center justify-between gap-2 py-2 text-sm">
              <div className="min-w-0">
                <p className="truncate" title={adjunto.nombre}>
                  {adjunto.nombre}
                </p>
                <p className="text-xs text-muted-foreground">
                  {tamanoArchivo(adjunto.tamano)} · {formatDateTime(adjunto.created_at)}
                </p>
              </div>
              <div className="flex shrink-0 items-center">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Descargar ${adjunto.nombre}`}
                  onClick={() => descargar(adjunto)}
                >
                  <Download className="size-4" />
                </Button>
                {(director || adjunto.creado_por === userId) && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-destructive"
                    aria-label={`Eliminar ${adjunto.nombre}`}
                    disabled={borrar.isPending}
                    onClick={() => quitar(adjunto.id, adjunto.nombre)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {editable && (
        <div className="space-y-2 border-t pt-3">
          <SelectorArchivosTarea
            archivos={archivos}
            onCambio={setArchivos}
            disabled={subir.isPending}
          />
          <Button
            size="sm"
            onClick={() => subir.mutate(archivos)}
            disabled={!archivos.length || subir.isPending}
          >
            {subir.isPending ? "Subiendo…" : "Adjuntar archivos"}
          </Button>
        </div>
      )}
    </div>
  );
}
