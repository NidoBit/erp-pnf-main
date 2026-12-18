"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, CornerDownRight, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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
import {
  abierta,
  estatusTarea,
  etiquetaRecurrencia,
  fechaTarea,
  hecha,
  selloEstatus,
  subtareasSinTerminar,
  tiposEvidenciaTarea,
} from "@/lib/tareas";
import { useConfirm } from "@/hooks/useConfirm";
import { toast } from "@/lib/toast";
import { useEffectiveIsDirector, useAuthStore } from "@/stores/auth";
import { refrescarTareas } from "./refrescarTareas";
import { AdjuntosTarea } from "./AdjuntosTarea";
import { ComentariosTarea } from "./ComentariosTarea";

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
  // El responsable también puede dividir su tarea en subtareas para otras personas.
  const puedeAgregarSubtareas = puedeAdministrar || tarea.asignado_a === userId;
  // Toda tarea la envía su responsable a validación y la aprueba o rechaza
  // quien la creó (o Dirección). Si quien la creó es quien la envía, se cierra.
  const esResponsable = tarea.asignado_a === userId;
  const puedeValidar = director || tarea.creado_por === userId;
  const puedeEnviar = director || esResponsable;
  const pendientesSubtareas = subtareasSinTerminar(subtareas);
  // Cancelar y rechazar piden un motivo opcional; iniciar y completar ya no se hacen aquí.
  const [motivo, setMotivo] = useState<"cancelar" | "rechazar" | null>(null);
  const [nota, setNota] = useState("");
  // El historial empieza comprimido y solo se consulta al desplegarlo.
  const [verHistorial, setVerHistorial] = useState(false);
  const historial = useQuery({
    queryKey: ["historial-tarea", tarea.id, userId],
    queryFn: () => historialTarea({ data: { id: tarea.id } }),
    enabled: verHistorial,
  });
  const cambio = useMutation({
    mutationFn: async (destino: TareaEstatus | "eliminar") => {
      const datos = { id: tarea.id, version: tarea.updated_at };
      if (destino === "eliminar") return eliminarTarea({ data: datos });
      return actualizarTareaEstatus({
        data: {
          ...datos,
          estatus: destino,
          nota: motivo ? nota.trim() || undefined : undefined,
        },
      });
    },
    onSuccess: (_, destino) => {
      const mensajes: Partial<Record<TareaEstatus | "eliminar", string>> = {
        eliminar: "Tarea eliminada",
        en_validacion:
          tarea.creado_por === userId ? "Tarea enviada y cerrada" : "Tarea enviada a validación",
        cerrada: "Tarea aprobada y cerrada",
        en_progreso:
          tarea.estatus === "en_validacion" ? "Tarea rechazada: vuelve a En progreso" : undefined,
      };
      toast.success(mensajes[destino] ?? "Estatus actualizado");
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
              {etiquetaRecurrencia(
                tarea.recurrencia_frecuencia,
                tarea.recurrencia_dia,
                tarea.recurrencia_hora,
              ) ?? "Activa"}
              {tarea.proxima_ejecucion && (
                <> · Próxima ejecución: {fechaTarea(tarea.proxima_ejecucion)}</>
              )}
            </p>
          )}
          {tarea.requiere_evidencia && (
            <p className="text-amber-700 dark:text-amber-400">
              {tarea.evidencia_tipos?.length
                ? `Para enviarse a validación requiere archivos: ${tiposEvidenciaTarea
                    .filter((t) => tarea.evidencia_tipos?.includes(t.id))
                    .map((t) => t.label)
                    .join(", ")}`
                : "Requiere documentos para enviarse a validación"}
            </p>
          )}
          {tarea.estatus === "en_validacion" && (
            <p className="text-muted-foreground">
              {puedeValidar
                ? "Revisa los documentos y aprueba o rechaza la tarea."
                : `En espera de la validación de ${tarea.creado_por_nombre ?? "quien creó la tarea"}.`}
            </p>
          )}
          {tarea.completada_at && (
            <p>
              {tarea.estatus === "cerrada" ? "Cerrada" : "Completada"} el{" "}
              {formatDateTime(tarea.completada_at)}
            </p>
          )}
        </div>
        {!soloConsulta && (
          <fieldset disabled={cambio.isPending} className="space-y-3">
            {motivo ? (
              <>
                <div>
                  <Label htmlFor="tarea-nota">
                    {motivo === "rechazar"
                      ? "Motivo del rechazo (opcional, se envía al responsable)"
                      : "Motivo de cancelación (opcional)"}
                  </Label>
                  <Textarea
                    id="tarea-nota"
                    maxLength={2000}
                    value={nota}
                    onChange={(e) => setNota(e.target.value)}
                  />
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setMotivo(null);
                      setNota("");
                    }}
                  >
                    Volver
                  </Button>
                  <Button
                    onClick={() =>
                      cambio.mutate(motivo === "rechazar" ? "en_progreso" : "cancelada")
                    }
                  >
                    {cambio.isPending
                      ? "Guardando…"
                      : motivo === "rechazar"
                        ? "Confirmar rechazo"
                        : "Confirmar cancelación"}
                  </Button>
                </div>
              </>
            ) : (
              <div className="flex flex-wrap gap-2 *:min-w-0 *:flex-1 sm:*:flex-none">
                {abierta(tarea.estatus) && puedeEnviar && (
                  <Button
                    onClick={() => cambio.mutate("en_validacion")}
                    disabled={pendientesSubtareas > 0}
                  >
                    {cambio.isPending ? "Enviando…" : "Enviar"}
                  </Button>
                )}
                {tarea.estatus === "en_validacion" && puedeValidar && (
                  <>
                    <Button onClick={() => cambio.mutate("cerrada")}>Aprobar y cerrar</Button>
                    <Button variant="outline" onClick={() => setMotivo("rechazar")}>
                      Rechazar
                    </Button>
                  </>
                )}
                {abierta(tarea.estatus) || tarea.estatus === "en_validacion"
                  ? director && (
                      <Button variant="outline" onClick={() => setMotivo("cancelar")}>
                        Cancelar tarea
                      </Button>
                    )
                  : (tarea.estatus === "cerrada"
                      ? puedeValidar
                      : director || (tarea.estatus === "completada" && esResponsable)) && (
                      <Button onClick={() => cambio.mutate("pendiente")}>Reabrir tarea</Button>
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
            {!soloConsulta && !tarea.padre_id && agregarSubtarea && puedeAgregarSubtareas && (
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
                        className={`break-words ${hecha(s.estatus) ? "line-through text-muted-foreground" : ""}`}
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
          <AdjuntosTarea
            tareaId={tarea.id}
            companyId={tarea.company_id}
            editable={!soloConsulta}
            tiposRequeridos={tarea.requiere_evidencia ? (tarea.evidencia_tipos ?? []) : []}
          />
        </section>
        <section className="border-t pt-3">
          <h2 className="font-semibold">Comentarios</h2>

          <ComentariosTarea
            tareaId={tarea.id}
            asignadoA={tarea.asignado_a}
            creadoPor={tarea.creado_por}
          />
        </section>
        <section className="border-t pt-3">
          <h2 className="font-semibold">
            <button
              type="button"
              className="flex w-full items-center gap-1 text-left hover:underline focus-visible:underline"
              aria-expanded={verHistorial}
              aria-controls={`historial-${tarea.id}`}
              onClick={() => setVerHistorial((v) => !v)}
            >
              <ChevronRight
                className={`size-4 shrink-0 transition-transform ${verHistorial ? "rotate-90" : ""}`}
                aria-hidden
              />
              Historial
            </button>
          </h2>
          {verHistorial && (
            <div id={`historial-${tarea.id}`}>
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
            </div>
          )}
        </section>
      </DialogContent>
    </Dialog>
  );
}
