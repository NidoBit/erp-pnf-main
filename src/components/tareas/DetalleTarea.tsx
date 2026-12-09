"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CornerDownRight, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  actualizarTareaEstatus,
  eliminarTarea,
  fotoHistorialTarea,
  historialTarea,
  type Tarea,
  type TareaEstatus,
} from "@/lib/api-client/tareas.functions";
import { formatDateTime } from "@/lib/format";
import { abierta, estatusTarea, etiquetaRecurrencia, fechaTarea, selloEstatus } from "@/lib/tareas";
import { useConfirm } from "@/hooks/useConfirm";
import { toast } from "@/lib/toast";
import { useEffectiveIsDirector, useAuthStore } from "@/stores/auth";
import { refrescarTareas } from "./refrescarTareas";
import { AdjuntosTarea } from "./AdjuntosTarea";
import { ComentariosTarea } from "./ComentariosTarea";

async function prepararFoto(archivo: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(archivo.type))
    throw new Error("Selecciona una foto JPG, PNG o WebP.");
  const url = URL.createObjectURL(archivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode().catch(() => {
      throw new Error("No se pudo leer la foto. Selecciona otra imagen.");
    });
    const canvas = document.createElement("canvas");
    const escala = Math.min(1, 1200 / Math.max(img.width, img.height));
    canvas.width = Math.max(1, Math.round(img.width * escala));
    canvas.height = Math.max(1, Math.round(img.height * escala));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("No se pudo preparar la foto.");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    for (const calidad of [0.82, 0.65, 0.45]) {
      const foto = canvas.toDataURL("image/jpeg", calidad);
      if (foto.length <= 700000) return foto;
    }
    throw new Error("La foto es demasiado grande. Selecciona una imagen de menor tamaño.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

function FotoCierre({ id }: { id: string }) {
  const userId = useAuthStore((s) => s.userId);
  const [ver, setVer] = useState(false);
  const foto = useQuery({
    queryKey: ["foto-tarea", id, userId],
    queryFn: () => fotoHistorialTarea({ data: { id } }),
    enabled: ver,
  });
  return (
    <div>
      <Button variant="link" size="sm" onClick={() => setVer(!ver)}>
        {ver ? "Ocultar foto" : "Ver foto de cierre"}
      </Button>
      {ver &&
        (foto.isError ? (
          <p role="alert">{foto.error.message}</p>
        ) : foto.data ? (
          <img
            src={foto.data}
            alt="Evidencia fotográfica del cierre de la tarea"
            className="max-h-96 max-w-full rounded-md object-contain"
          />
        ) : (
          <p>Cargando foto…</p>
        ))}
    </div>
  );
}

export function DetalleTarea({
  tarea,
  subtareas = [],
  cerrar,
  editar,
  abrirSubtarea,
  agregarSubtarea,
  soloConsulta = false,
}: {
  tarea: Tarea;
  subtareas?: Tarea[];
  cerrar: () => void;
  editar: () => void;
  abrirSubtarea?: (tarea: Tarea) => void;
  agregarSubtarea?: () => void;
  soloConsulta?: boolean;
}) {
  const qc = useQueryClient();
  const confirmar = useConfirm();
  const userId = useAuthStore((s) => s.userId);
  const director = useEffectiveIsDirector();
  // El responsable solo comenta, cambia estatus y administra adjuntos.
  // Editar, reasignar o eliminar queda en Dirección o en quien creó la tarea.
  const puedeAdministrar = director || tarea.creado_por === userId;
  const [captura, setCaptura] = useState<"completada" | "cancelada" | null>(null);
  const [nota, setNota] = useState("");
  const [archivo, setArchivo] = useState<File>();
  const historial = useQuery({
    queryKey: ["historial-tarea", tarea.id, userId],
    queryFn: () => historialTarea({ data: { id: tarea.id } }),
  });
  const cambio = useMutation({
    mutationFn: async (destino: TareaEstatus | "eliminar") => {
      const datos = { id: tarea.id, version: tarea.updated_at };
      if (destino === "eliminar") return eliminarTarea({ data: datos });
      return actualizarTareaEstatus({
        data: {
          ...datos,
          estatus: destino,
          nota: captura ? nota.trim() || undefined : undefined,
          foto: destino === "completada" && archivo ? await prepararFoto(archivo) : undefined,
        },
      });
    },
    onSuccess: (_, destino) => {
      toast.success(destino === "eliminar" ? "Tarea eliminada" : "Estatus actualizado");
      cerrar();
    },
    onError: (e) => toast.error(e.message),
    onSettled: () => refrescarTareas(qc, tarea.obra_id),
  });
  async function borrar() {
    if (
      await confirmar({
        title: "¿Eliminar esta tarea?",
        description: `Se eliminarán «${tarea.titulo}», su historial y sus fotos. Esta acción es permanente.`,
        confirmLabel: "Eliminar tarea",
        cancelLabel: "Conservar tarea",
        destructive: true,
      })
    )
      cambio.mutate("eliminar");
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !cambio.isPending) cerrar();
      }}
    >
      <DialogContent className="!h-auto !max-w-xl">
        <DialogHeader>
          <DialogTitle className="pr-7 break-words">{tarea.titulo}</DialogTitle>
        </DialogHeader>
        <div className="space-y-1 text-sm">
          {tarea.descripcion && (
            <p className="whitespace-pre-wrap break-words">{tarea.descripcion}</p>
          )}
          <p>
            {estatusTarea[tarea.estatus]} · {tarea.asignado_nombre ?? "Sin nombre"} ·{" "}
            {fechaTarea(tarea.fecha_limite)}
          </p>
          <p className="text-muted-foreground">
            Creada por {tarea.creado_por_nombre ?? "usuario registrado"} el{" "}
            {formatDateTime(tarea.created_at)}
          </p>
          <p>{tarea.prioridad ? `Prioridad: ${tarea.prioridad}` : "Sin prioridad"}</p>
          {tarea.es_recurrente && (
            <p className="text-muted-foreground">
              Recurrencia:{" "}
              {etiquetaRecurrencia(tarea.recurrencia_dia, tarea.recurrencia_hora) ?? "Activa"}
            </p>
          )}
          {tarea.requiere_evidencia && (
            <p className="text-amber-700 dark:text-amber-400">
              Requiere archivo de evidencia para completarse
            </p>
          )}
          {tarea.completada_at && <p>Completada el {formatDateTime(tarea.completada_at)}</p>}
        </div>
        {!soloConsulta && (
          <fieldset disabled={cambio.isPending} className="space-y-3">
            {captura ? (
              <>
                <div>
                  <Label htmlFor="tarea-nota">
                    {captura === "cancelada"
                      ? "Motivo de cancelación (opcional)"
                      : "Nota de cierre (opcional)"}
                  </Label>
                  <Textarea
                    id="tarea-nota"
                    maxLength={2000}
                    value={nota}
                    onChange={(e) => setNota(e.target.value)}
                  />
                </div>
                {captura === "completada" && (
                  <div>
                    <Label htmlFor="tarea-foto">
                      {tarea.requiere_evidencia
                        ? "Archivo de evidencia * (obligatorio)"
                        : "Foto de cierre (opcional)"}
                    </Label>
                    <Input
                      id="tarea-foto"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => setArchivo(e.target.files?.[0])}
                    />
                  </div>
                )}
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setCaptura(null);
                      setArchivo(undefined);
                      setNota("");
                    }}
                  >
                    Volver
                  </Button>
                  <Button
                    onClick={() => cambio.mutate(captura)}
                    disabled={
                      captura === "completada" && Boolean(tarea.requiere_evidencia) && !archivo
                    }
                  >
                    {cambio.isPending
                      ? "Guardando…"
                      : captura === "cancelada"
                        ? "Confirmar cancelación"
                        : "Completar tarea"}
                  </Button>
                </div>
              </>
            ) : (
              <div className="flex flex-wrap gap-2">
                {tarea.estatus === "pendiente" && (
                  <Button onClick={() => cambio.mutate("en_progreso")}>Iniciar tarea</Button>
                )}
                {abierta(tarea.estatus) ? (
                  <>
                    <Button variant="outline" onClick={() => setCaptura("completada")}>
                      Completar con evidencia
                    </Button>
                    {director && (
                      <Button variant="outline" onClick={() => setCaptura("cancelada")}>
                        Cancelar tarea
                      </Button>
                    )}
                  </>
                ) : (
                  (director || tarea.estatus !== "cancelada") && (
                    <Button onClick={() => cambio.mutate("pendiente")}>Reabrir tarea</Button>
                  )
                )}
                {puedeAdministrar && (
                  <>
                    <Button variant="outline" onClick={editar}>
                      Editar tarea
                    </Button>
                    <Button variant="ghost" className="text-destructive" onClick={borrar}>
                      Eliminar tarea
                    </Button>
                  </>
                )}
              </div>
            )}
          </fieldset>
        )}
        <section className="border-t pt-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold">Subtareas</h2>
            {!soloConsulta && !tarea.padre_id && agregarSubtarea && puedeAdministrar && (
              <Button size="sm" variant="outline" onClick={agregarSubtarea}>
                <Plus />
                Agregar subtarea
              </Button>
            )}
          </div>
          {tarea.padre_id ? (
            <p className="text-sm text-muted-foreground">Esta tarea es una subtarea.</p>
          ) : !subtareas.length ? (
            <p className="text-sm text-muted-foreground">Sin subtareas.</p>
          ) : (
            <ul className="divide-y">
              {subtareas.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-3 py-2 text-left text-sm underline-offset-2 hover:underline focus-visible:underline disabled:no-underline"
                    onClick={() => abrirSubtarea?.(s)}
                    disabled={!abrirSubtarea}
                  >
                    <span className="flex min-w-0 items-center gap-1">
                      <CornerDownRight
                        className="size-4 shrink-0 text-muted-foreground"
                        aria-hidden
                      />
                      <span
                        className={`break-words ${s.estatus === "completada" ? "line-through text-muted-foreground" : ""}`}
                      >
                        {s.titulo}
                      </span>
                    </span>
                    <Badge
                      variant="outline"
                      className={`shrink-0 border-transparent ${selloEstatus[s.estatus]}`}
                    >
                      {estatusTarea[s.estatus]}
                    </Badge>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="border-t pt-3">
          <h2 className="font-semibold">Adjuntos</h2>
          <AdjuntosTarea tareaId={tarea.id} companyId={tarea.company_id} editable={!soloConsulta} />
        </section>
        <section className="border-t pt-3">
          <h2 className="font-semibold">Comentarios</h2>
          <p className="text-xs text-muted-foreground">
            Conversación entre quien asignó la tarea y el responsable.
          </p>
          <ComentariosTarea
            tareaId={tarea.id}
            asignadoA={tarea.asignado_a}
            creadoPor={tarea.creado_por}
          />
        </section>
        <section className="border-t pt-3">
          <h2 className="font-semibold">Historial</h2>
          {historial.isLoading ? (
            <p>Cargando historial…</p>
          ) : historial.isError ? (
            <p role="alert">{historial.error.message}</p>
          ) : !historial.data?.length ? (
            <p className="text-sm text-muted-foreground">Sin movimientos registrados.</p>
          ) : (
            <ol className="divide-y">
              {historial.data.map((h) => (
                <li key={h.id} className="py-2 text-sm">
                  <p>
                    <strong>{h.accion}</strong> · {h.actor_nombre}
                  </p>
                  <time className="text-xs text-muted-foreground" dateTime={h.fecha}>
                    {formatDateTime(h.fecha)}
                  </time>
                  {h.nota && <p className="whitespace-pre-wrap break-words">{h.nota}</p>}
                  {h.tiene_foto && <FotoCierre id={h.id} />}
                </li>
              ))}
            </ol>
          )}
        </section>
      </DialogContent>
    </Dialog>
  );
}
