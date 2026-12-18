"use client";

import { useId, useRef, useState, type DragEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@/lib/server-fn/client";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Circle,
  File as FileIcon,
  FileCode,
  FileImage,
  FileSpreadsheet,
  FileText,
  Loader2,
  Paperclip,
  Presentation,
  X,
} from "lucide-react";
import { toast } from "@/lib/toast";
import { useConfirm } from "@/hooks/useConfirm";
import { useEffectiveIsDirector, useAuthStore } from "@/stores/auth";
import { eliminarAdjuntoTarea, listAdjuntosTarea } from "@/lib/api-client/tareas.functions";
import { formatDateTime } from "@/lib/format";
import {
  acceptArchivosTarea,
  archivoTareaPermitido,
  extensionArchivoTarea,
  maxAdjuntoTarea,
  tamanoArchivo,
  tipoEvidenciaDeArchivo,
  tiposEvidenciaTarea,
  type TipoEvidenciaTarea,
} from "@/lib/tareas";
import { descargarAdjuntoTarea, subirAdjuntoTarea } from "./adjuntos";

const iconoPorTipo: Record<TipoEvidenciaTarea, { icono: typeof FileIcon; color: string }> = {
  excel: { icono: FileSpreadsheet, color: "text-emerald-700" },
  word: { icono: FileText, color: "text-blue-700" },
  powerpoint: { icono: Presentation, color: "text-orange-700" },
  pdf: { icono: FileText, color: "text-red-700" },
  xml: { icono: FileCode, color: "text-violet-700" },
  imagen: { icono: FileImage, color: "text-sky-700" },
};

function IconoArchivo({ nombre }: { nombre: string }) {
  const tipo = tipoEvidenciaDeArchivo(nombre);
  const { icono: Icono, color } = tipo
    ? iconoPorTipo[tipo]
    : { icono: FileIcon, color: "text-muted-foreground" };
  return <Icono className={`size-5 shrink-0 ${color}`} aria-hidden />;
}

export function AdjuntosTarea({
  tareaId,
  companyId,
  editable,
  tiposRequeridos = [],
}: {
  tareaId: string;
  companyId: string;
  editable: boolean;
  /** Tipos de archivo que pidió quien creó la tarea para poder enviarla. */
  tiposRequeridos?: readonly TipoEvidenciaTarea[];
}) {
  const qc = useQueryClient();
  const confirmar = useConfirm();
  const userId = useAuthStore((s) => s.userId);
  const director = useEffectiveIsDirector();
  const listar = useServerFn(listAdjuntosTarea);
  const eliminar = useServerFn(eliminarAdjuntoTarea);
  const inputId = useId();
  const carrusel = useRef<HTMLUListElement>(null);
  const [arrastrando, setArrastrando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lista = useQuery({
    queryKey: ["adjuntos-tarea", tareaId],
    queryFn: () => listar({ data: { id: tareaId } }),
  });

  function invalidar() {
    qc.invalidateQueries({ queryKey: ["adjuntos-tarea", tareaId] });
  }

  // Los archivos se suben en cuanto se eligen o se sueltan: no hay botón de confirmar.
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
      return { fallidos, total: pendientes.length };
    },
    onSuccess: ({ fallidos, total }) => {
      if (fallidos.length) toast.error(`No se pudieron subir: ${fallidos.join(", ")}`);
      else toast.success(total === 1 ? "Archivo adjunto" : "Archivos adjuntos");
      invalidar();
    },
  });

  function agregar(elegidos: File[]) {
    if (!elegidos.length || subir.isPending) return;
    const valido = (archivo: File) =>
      archivoTareaPermitido(archivo) &&
      Boolean(extensionArchivoTarea(archivo)) &&
      archivo.size <= maxAdjuntoTarea;
    const rechazados = elegidos.filter((a) => !valido(a));
    setError(
      rechazados.length
        ? `No se adjuntaron ${rechazados.map((a) => a.name).join(", ")}. Solo Excel, Word, PowerPoint, PDF, XML e imágenes de hasta 25 MB.`
        : null,
    );
    const validos = elegidos.filter(valido);
    if (validos.length) subir.mutate(validos);
  }

  function soltar(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setArrastrando(false);
    agregar(Array.from(e.dataTransfer.files));
  }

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

  const adjuntos = lista.data ?? [];
  const subidos = new Set(adjuntos.map((a) => tipoEvidenciaDeArchivo(a.nombre)));
  const requeridos = tiposEvidenciaTarea.filter((t) => tiposRequeridos.includes(t.id));

  return (
    <div className="space-y-2">
      {requeridos.length > 0 && (
        <ul
          className="flex flex-wrap items-center gap-1.5 text-xs"
          aria-label="Archivos requeridos"
        >
          <li className="text-muted-foreground">Requeridos:</li>
          {requeridos.map((t) => {
            const listo = subidos.has(t.id);
            return (
              <li
                key={t.id}
                title={t.extensiones.join(", ")}
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 ${
                  listo
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "text-muted-foreground"
                }`}
              >
                {listo ? (
                  <Check className="size-3" aria-hidden />
                ) : (
                  <Circle className="size-3" aria-hidden />
                )}
                {t.label}
                <span className="sr-only">{listo ? "(adjuntado)" : "(pendiente)"}</span>
              </li>
            );
          })}
        </ul>
      )}
      {lista.isLoading ? (
        <p className="text-sm">Cargando adjuntos…</p>
      ) : lista.isError ? (
        <p role="alert" className="text-sm">
          {lista.error.message}
        </p>
      ) : (
        // El botón para adjuntar queda fijo a la izquierda; los archivos forman
        // un carrusel horizontal a su derecha.
        <div className="flex items-stretch gap-2">
          {editable && (
            <div className="w-44 shrink-0">
              <label
                htmlFor={inputId}
                onDragOver={(e) => {
                  e.preventDefault();
                  setArrastrando(true);
                }}
                onDragLeave={() => setArrastrando(false)}
                onDrop={soltar}
                className={`flex h-full min-h-[3.25rem] cursor-pointer items-center gap-2 rounded-md border border-dashed px-2.5 py-2 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground ${
                  arrastrando ? "border-primary bg-primary/5 text-foreground" : ""
                } ${subir.isPending ? "pointer-events-none opacity-70" : ""}`}
              >
                {subir.isPending ? (
                  <Loader2 className="size-5 shrink-0 animate-spin" aria-hidden />
                ) : (
                  <Paperclip className="size-5 shrink-0" aria-hidden />
                )}
                <span className="min-w-0">
                  <span className="block font-medium">
                    {subir.isPending ? "Subiendo…" : "Adjuntar archivos"}
                  </span>
                  <span className="block text-xs">Arrastra o haz clic · hasta 25 MB</span>
                </span>
              </label>
              <input
                id={inputId}
                type="file"
                multiple
                accept={acceptArchivosTarea}
                className="sr-only"
                disabled={subir.isPending}
                onChange={(e) => {
                  agregar(Array.from(e.target.files ?? []));
                  e.target.value = "";
                }}
              />
            </div>
          )}
          {adjuntos.length > 0 ? (
            <div className="relative flex min-w-0 flex-1 items-center">
              {adjuntos.length > 1 && (
                <button
                  type="button"
                  aria-label="Ver adjuntos anteriores"
                  className="absolute left-1 z-10 hidden size-7 items-center justify-center rounded-full border bg-background shadow-sm hover:bg-muted sm:inline-flex"
                  onClick={() => carrusel.current?.scrollBy({ left: -232, behavior: "smooth" })}
                >
                  <ChevronLeft className="size-4" />
                </button>
              )}
              <ul
                ref={carrusel}
                aria-label="Archivos adjuntos"
                className="flex min-w-0 flex-1 snap-x snap-mandatory gap-2 overflow-x-auto scroll-smooth pb-1 [scrollbar-width:thin]"
              >
                {adjuntos.map((adjunto) => (
                  <li
                    key={adjunto.id}
                    className="group relative flex w-56 shrink-0 snap-start items-center gap-2 rounded-md border bg-background px-2.5 py-2 text-sm"
                  >
                    <IconoArchivo nombre={adjunto.nombre} />
                    <button
                      type="button"
                      className="min-w-0 flex-1 rounded text-left focus-visible:outline-2 focus-visible:outline-ring"
                      title={`Descargar ${adjunto.nombre}`}
                      onClick={() => descargar(adjunto)}
                    >
                      <span className="block truncate font-medium underline-offset-2 group-hover:underline">
                        {adjunto.nombre}
                      </span>
                      <span className="block text-xs text-muted-foreground tabular-nums">
                        {tamanoArchivo(adjunto.tamano)} · {formatDateTime(adjunto.created_at)}
                      </span>
                    </button>
                    {(director || adjunto.creado_por === userId) && (
                      <button
                        type="button"
                        className="inline-flex size-7 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-destructive/10 hover:text-destructive focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50"
                        aria-label={`Eliminar ${adjunto.nombre}`}
                        disabled={borrar.isPending}
                        onClick={() => quitar(adjunto.id, adjunto.nombre)}
                      >
                        <X className="size-4" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
              {adjuntos.length > 1 && (
                <button
                  type="button"
                  aria-label="Ver más adjuntos"
                  className="absolute right-1 z-10 hidden size-7 items-center justify-center rounded-full border bg-background shadow-sm hover:bg-muted sm:inline-flex"
                  onClick={() => carrusel.current?.scrollBy({ left: 232, behavior: "smooth" })}
                >
                  <ChevronRight className="size-4" />
                </button>
              )}
            </div>
          ) : (
            <p className="self-center text-sm text-muted-foreground">Sin archivos adjuntos.</p>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
