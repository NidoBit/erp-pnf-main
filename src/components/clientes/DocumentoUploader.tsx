"use client";

import { useRef, useState } from "react";
import { useServerFn } from "@/lib/server-fn/client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/lib/toast";
import { supabase } from "@/integrations/supabase/client";
import {
  subirDocumentoCliente,
  eliminarDocumentoCliente,
} from "@/lib/api-client/clientes.functions";
import { estadoVencimiento } from "@/lib/format";
import { DocumentoUploaderView } from "@/components/DocumentoUploaderView";

const BUCKET = "clientes-docs";

export function DocumentoUploader({
  clienteId,
  companyId,
  tipo,
  titulo,
  url,
  vencimiento,
  canEdit,
}: {
  clienteId: string;
  companyId: string;
  tipo: "constancia" | "opinion";
  titulo: string;
  url: string | null;
  vencimiento: string | null;
  canEdit: boolean;
}) {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingVenc, setPendingVenc] = useState<string>(vencimiento ?? "");
  const [uploading, setUploading] = useState(false);

  const estado = estadoVencimiento(vencimiento, url);

  const guardar = useServerFn(subirDocumentoCliente);
  const eliminar = useServerFn(eliminarDocumentoCliente);

  const saveM = useMutation({
    mutationFn: guardar,
    onSuccess: () => {
      toast.success("Documento actualizado");
      qc.invalidateQueries({ queryKey: ["cliente", clienteId] });
      qc.invalidateQueries({ queryKey: ["clientes"] });
      setPendingFile(null);
      if (fileRef.current) fileRef.current.value = "";
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const delM = useMutation({
    mutationFn: eliminar,
    onSuccess: () => {
      toast.success("Documento eliminado");
      qc.invalidateQueries({ queryKey: ["cliente", clienteId] });
      qc.invalidateQueries({ queryKey: ["clientes"] });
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
    if (!pendingFile && !pendingVenc) {
      toast.error("Selecciona archivo o fecha");
      return;
    }
    let path = url;
    if (pendingFile) {
      setUploading(true);
      const ext = pendingFile.name.split(".").pop() || "pdf";
      const filename = `${tipo}-${Date.now()}.${ext}`;
      path = `${companyId}/${clienteId}/${filename}`;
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
        id: clienteId,
        tipo,
        path: path || "",
        vencimiento: pendingVenc || null,
      },
    });
  }

  return (
    <DocumentoUploaderView
      titulo={titulo}
      url={url}
      vencimiento={vencimiento}
      canEdit={canEdit}
      conVencimiento={true}
      estado={estado}
      fileRef={fileRef}
      pendingVenc={pendingVenc}
      saving={uploading || saveM.isPending}
      deleting={delM.isPending}
      accept=".pdf,application/pdf"
      fileLabel="Archivo (PDF)"
      onDownload={descargar}
      onDelete={() => delM.mutate({ data: { id: clienteId, tipo } })}
      onSubmit={onSubmit}
      onFileChange={setPendingFile}
      onDateChange={setPendingVenc}
    />
  );
}
