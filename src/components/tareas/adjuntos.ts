"use client";

import { supabase } from "@/integrations/supabase/client";
import { registrarAdjuntoTarea, type AdjuntoTarea } from "@/lib/api-client/tareas.functions";
import { bucketAdjuntosTarea, extensionArchivoTarea, maxAdjuntoTarea } from "@/lib/tareas";

export async function subirAdjuntoTarea({
  archivo,
  companyId,
  tareaId,
}: {
  archivo: File;
  companyId: string;
  tareaId: string;
}) {
  if (archivo.size > maxAdjuntoTarea) {
    throw new Error(`${archivo.name} supera el límite de 25 MB`);
  }
  const extension = extensionArchivoTarea(archivo);
  if (!extension) throw new Error(`${archivo.name} no tiene una extensión reconocible`);

  const path = `${companyId}/${tareaId}/${crypto.randomUUID()}${extension}`;
  const subida = await supabase.storage.from(bucketAdjuntosTarea).upload(path, archivo, {
    contentType: archivo.type || "application/octet-stream",
    upsert: false,
  });
  if (subida.error) throw new Error(`No se pudo subir ${archivo.name}: ${subida.error.message}`);

  try {
    await registrarAdjuntoTarea({
      data: { tareaId, nombre: archivo.name, path, tamano: archivo.size },
    });
  } catch (error) {
    await supabase.storage.from(bucketAdjuntosTarea).remove([path]);
    throw error;
  }
}

export async function descargarAdjuntoTarea(adjunto: Pick<AdjuntoTarea, "path" | "nombre">) {
  const { data, error } = await supabase.storage
    .from(bucketAdjuntosTarea)
    .createSignedUrl(adjunto.path, 60, { download: adjunto.nombre });
  if (error || !data?.signedUrl) {
    throw new Error("No se pudo generar el enlace de descarga");
  }
  window.open(data.signedUrl, "_blank");
}
