import { supabase } from "@/integrations/supabase/client";

const COTIZACIONES_PDF_BUCKET = "cotizaciones-proveedores";

/** Mensaje de error si el archivo no sirve como PDF de la cotización. */
export function errorPdfCotizacion(archivo: File): string | null {
  if (
    !archivo.name.toLowerCase().endsWith(".pdf") ||
    (archivo.type && archivo.type !== "application/pdf")
  ) {
    return "Selecciona un archivo PDF";
  }
  if (archivo.size > 20 * 1024 * 1024) return "El PDF no puede superar 20 MB";
  return null;
}

/** Sube el PDF y llama a `guardar` con su ruta; si falla, borra lo que subió. */
export async function conPdfCotizacion<T>(
  solicitud: { id: string; company_id: string },
  archivo: File,
  guardar: (pdf: { pdfPath: string; pdfNombre: string }) => Promise<T>,
): Promise<T> {
  const id = crypto.randomUUID().replace(/-/g, "");
  const pdfPath = `${solicitud.company_id}/${solicitud.id}/${id}.pdf`;
  const bucket = supabase.storage.from(COTIZACIONES_PDF_BUCKET);
  const { error } = await bucket.upload(pdfPath, archivo, {
    contentType: "application/pdf",
    upsert: false,
  });
  if (error) throw new Error(`No se pudo cargar el PDF: ${error.message}`);
  try {
    return await guardar({ pdfPath, pdfNombre: archivo.name });
  } catch (e) {
    await bucket.remove([pdfPath]);
    throw e;
  }
}
