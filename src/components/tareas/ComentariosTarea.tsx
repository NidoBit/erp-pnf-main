"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/lib/toast";
import { useAuthStore, useEffectiveIsDirector } from "@/stores/auth";
import { comentarTarea, listComentariosTarea } from "@/lib/api-client/tareas.functions";
import { formatDateTime } from "@/lib/format";

/** Comentarios que se muestran al inicio y que se agregan con cada "ver anteriores". */
const LOTE_COMENTARIOS = 5;

export function ComentariosTarea({
  tareaId,
  asignadoA,
  creadoPor,
}: {
  tareaId: string;
  asignadoA: string;
  creadoPor: string;
}) {
  const qc = useQueryClient();
  const userId = useAuthStore((s) => s.userId);
  const director = useEffectiveIsDirector();
  const [comentario, setComentario] = useState("");
  // Se muestran los más recientes; los anteriores se cargan de 5 en 5.
  const [visibles, setVisibles] = useState(LOTE_COMENTARIOS);
  const lista = useQuery({
    queryKey: ["comentarios-tarea", tareaId],
    queryFn: () => listComentariosTarea({ data: { id: tareaId } }),
  });
  const enviar = useMutation({
    mutationFn: (texto: string) => comentarTarea({ data: { id: tareaId, comentario: texto } }),
    onSuccess: () => {
      setComentario("");
      // El comentario nuevo se suma sin ocultar uno de los que ya se veían.
      setVisibles((v) => v + 1);
      qc.invalidateQueries({ queryKey: ["comentarios-tarea", tareaId] });
    },
    onError: (e) => toast.error(e.message),
  });

  const texto = comentario.trim();
  const puedeComentar =
    Boolean(userId) && (userId === asignadoA || userId === creadoPor || director);
  const inputId = `comentario-tarea-${tareaId}`;

  return (
    <div className="space-y-3">
      {lista.isLoading ? (
        <p className="text-sm">Cargando comentarios…</p>
      ) : lista.isError ? (
        <p role="alert" className="text-sm">
          {lista.error.message}
        </p>
      ) : !lista.data?.length ? (
        <p className="text-sm text-muted-foreground">Sin comentarios.</p>
      ) : (
        <div>
          {lista.data.length > visibles && (
            <Button
              variant="link"
              size="sm"
              className="px-0"
              onClick={() => setVisibles((v) => v + LOTE_COMENTARIOS)}
            >
              Ver comentarios anteriores (quedan {lista.data.length - visibles})
            </Button>
          )}
          <ol className="divide-y">
            {lista.data.slice(-visibles).map((c) => (
              <li key={c.id} className="py-2 text-sm">
                <p className="whitespace-pre-wrap break-words">{c.comentario}</p>
                <p className="text-xs text-muted-foreground">
                  {c.autor_nombre} ·{" "}
                  <time dateTime={c.created_at}>{formatDateTime(c.created_at)}</time>
                </p>
              </li>
            ))}
          </ol>
        </div>
      )}
      {puedeComentar && (
        <div className="space-y-2 border-t pt-3">
          <Label htmlFor={inputId}>Nuevo comentario</Label>
          <Textarea
            id={inputId}
            value={comentario}
            maxLength={2000}
            placeholder="Escribe un comentario…"
            disabled={enviar.isPending}
            onChange={(e) => setComentario(e.target.value)}
          />
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">{comentario.length}/2000</p>
            <Button
              size="sm"
              disabled={!texto || enviar.isPending}
              onClick={() => enviar.mutate(texto)}
            >
              {enviar.isPending ? "Enviando…" : "Comentar"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
