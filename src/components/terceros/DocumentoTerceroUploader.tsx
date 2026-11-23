"use client";

import { useRef, useState } from "react";
import { useServerFn } from "@/lib/server-fn/client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/lib/toast";
import { supabase } from "@/integrations/supabase/client";
import {
  subirDocumentoTercero,
  eliminarDocumentoTercero,
} from "@/lib/api-client/terceros.functions";
import { estadoVencimiento } from "@/lib/format";
import { DocumentoUploaderView } from "@/components/DocumentoUploaderView";
import type { TerceroDocTipo } from "./constants";

const BUCKET = "terceros-docs";

export function DocumentoTerceroUploader({
  terceroId,
  companyId,
  tipo,
  titulo,
  url,
  vencimiento,
  canEdit,
  conVencimiento = false,
}: {
  terceroId: string;
  companyId: string;
  tipo: TerceroDocTipo;
  titulo: string;
  url: string | null;
  vencimiento: string | null;
  canEdit: boolean;
  conVencimiento?: boolean;
}) {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingVenc, setPendingVenc] = useState<string>(vencimiento ?? "");
  const [uploading, setUploading] = useState(false);

  const estado = conVencimiento
    ? estadoVencimiento(vencimiento, url)
    : url
      ? "ok"
      : "sin_documento";

  const guardar = useServerFn(subirDocumentoTercero);
  const eliminar = useServerFn(eliminarDocumentoTercero);

  const saveM = useMutation({
    mutationFn: guardar,
    onSuccess: () => {
      toast.success("Documento actualizado");
      qc.invalidateQueries({ queryKey: ["tercero", terceroId] });
      qc.invalidateQueries({ queryKey: ["terceros"] });
      setPendingFile(null);
      if (fileRef.current) fileRef.current.value = "";
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const delM = useMutation({
    mutationFn: eliminar,
    onSuccess: () => {
      toast.success("Documento eliminado");
      qc.invalidateQueries({ queryKey: ["tercero", terceroId] });
      qc.invalidateQueries({ queryKey: ["terceros"] });
      setPendingVenc("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  async function descargar() {
    if (!url) return;
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(url, 60);
    if (error || !data?.signedUrl) {
      toast.error("No se pudo generar enlace");
      return;
    }
    window.open(data.signedUrl, "_blank");
  }

  async function onSubmit() {
    if (!pendingFile && !(conVencimiento && pendingVenc)) {
      toast.error("Selecciona un archivo");
      return;
    }
    let path = url;
    if (pendingFile) {
      setUploading(true);
      const ext = pendingFile.name.split(".").pop() || "pdf";
      const filename = `${tipo}-${Date.now()}.${ext}`;
      path = `${companyId}/${terceroId}/${filename}`;
      const { error } = await supabase.storage
        .from(BUCKET)
        .upload(path, pendingFile, { upsert: true, contentType: pendingFile.type });
      setUploading(false);
      if (error) {
        toast.error(`Error al subir: ${error.message}`);
        return;
      }
    }
    saveM.mutate({
      data: {
        tercero_id: terceroId,
        tipo,
        path: path || "",
        fecha_vencimiento: conVencimiento ? pendingVenc || null : null,
      },
    });
  }

  return (
    <DocumentoUploaderView
      titulo={titulo}
      url={url}
      vencimiento={vencimiento}
      canEdit={canEdit}
      conVencimiento={conVencimiento}
      estado={estado}
      fileRef={fileRef}
      pendingVenc={pendingVenc}
      saving={uploading || saveM.isPending}
      deleting={delM.isPending}
      accept=".pdf,image/*"
      fileLabel="Archivo (PDF/Imagen)"
      onDownload={descargar}
      onDelete={() => delM.mutate({ data: { tercero_id: terceroId, tipo } })}
      onSubmit={onSubmit}
      onFileChange={setPendingFile}
      onDateChange={setPendingVenc}
    />
  );
}
