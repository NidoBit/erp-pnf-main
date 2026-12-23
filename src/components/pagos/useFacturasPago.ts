"use client";

import { useEffect, useState } from "react";
import { useQuery, type QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getFacturasOrigen } from "@/lib/api-client/pagos.functions";
import type { DatosCfdi } from "@/lib/cfdi";
import {
  bucketFacturasPago,
  facturasCubren,
  maxArchivoFactura,
  type FacturaSubida,
  type OrigenPago,
} from "@/lib/facturas-pago";
import { toast } from "@/lib/toast";
import { useAuthStore } from "@/stores/auth";

/** Una factura elegida en pantalla que todavía no se sube. */
export type FacturaBorrador = {
  id: string;
  pdf: File | null;
  xml: File | null;
  cfdi: DatosCfdi | null;
};

export const facturaVacia = (): FacturaBorrador => ({
  id: crypto.randomUUID(),
  pdf: null,
  xml: null,
  cfdi: null,
});

/** Todas las facturas tienen PDF y XML válido, y ninguna está repetida. */
export function facturasListas(facturas: FacturaBorrador[]) {
  return (
    facturas.length > 0 &&
    facturas.every((f) => f.pdf && f.xml && f.cfdi) &&
    new Set(facturas.map((f) => f.cfdi?.uuid)).size === facturas.length
  );
}

/** Mensaje de error si el archivo no sirve; null si está bien. */
export function validarArchivo(archivo: File, extension: ".pdf" | ".xml") {
  if (!archivo.name.toLowerCase().endsWith(extension)) {
    return `${archivo.name} no es un archivo ${extension.slice(1).toUpperCase()}`;
  }
  if (archivo.size > maxArchivoFactura) return `${archivo.name} supera el límite de 10 MB`;
  return null;
}

export async function descargarFactura(path: string, nombre: string) {
  const { data, error } = await supabase.storage
    .from(bucketFacturasPago)
    .createSignedUrl(path, 60, { download: nombre });
  if (error || !data?.signedUrl) {
    toast.error("No se pudo generar el enlace de descarga");
    return;
  }
  window.open(data.signedUrl, "_blank");
}

/** Refresca todo lo que muestra facturas, complementos o sus pendientes. */
export function invalidarFacturas(qc: QueryClient) {
  for (const clave of [
    "pagos-facturas",
    "pagos-oc",
    "facturas-origen",
    "facturas-oc",
    "notificaciones",
  ]) {
    qc.invalidateQueries({ queryKey: [clave] });
  }
}

type Subir = (archivo: File, extension: "pdf" | "xml") => Promise<string>;

/**
 * Da a `usar` una función para subir archivos. Si algo falla, borra lo que se
 * alcanzó a subir (Storage no deja borrar lo que ya quedó registrado).
 */
export async function conArchivosSubidos<T>(usar: (subir: Subir) => Promise<T>): Promise<T> {
  const { userId, profile } = useAuthStore.getState();
  if (!userId || !profile?.company_id) throw new Error("Tu sesión expiró. Vuelve a entrar");
  const carpeta = `${profile.company_id}/${userId}`;
  const bucket = supabase.storage.from(bucketFacturasPago);
  const paths: string[] = [];
  try {
    return await usar(async (archivo, extension) => {
      const path = `${carpeta}/${crypto.randomUUID()}.${extension}`;
      const { error } = await bucket.upload(path, archivo, {
        contentType: extension === "pdf" ? "application/pdf" : "text/xml",
        upsert: false,
      });
      if (error) throw new Error(`No se pudo subir ${archivo.name}: ${error.message}`);
      paths.push(path);
      return path;
    });
  } catch (error) {
    if (paths.length) await bucket.remove(paths);
    throw error;
  }
}

/** Sube el PDF y el XML de cada factura y llama a `guardar` con sus rutas. */
export function conFacturasSubidas<T>(
  facturas: FacturaBorrador[],
  guardar: (subidas: FacturaSubida[]) => Promise<T>,
): Promise<T> {
  return conArchivosSubidos(async (subir) => {
    const subidas: FacturaSubida[] = [];
    for (const f of facturas) {
      if (!f.pdf || !f.xml) throw new Error("Falta el PDF o el XML de una factura");
      subidas.push({
        pdfPath: await subir(f.pdf, "pdf"),
        pdfNombre: f.pdf.name,
        xmlPath: await subir(f.xml, "xml"),
        xmlNombre: f.xml.name,
      });
    }
    return guardar(subidas);
  });
}

/** Estado de facturas de la ventana «Registrar pago». */
export function useFacturasPago({
  origenTipo,
  origenId,
  monto,
  open,
}: {
  origenTipo: OrigenPago;
  origenId: string;
  monto: number;
  open: boolean;
}) {
  const [facturas, setFacturas] = useState<FacturaBorrador[]>(() => [facturaVacia()]);
  // Al cerrar la ventana los campos de archivo se vacían; lo elegido, también.
  useEffect(() => {
    if (!open) setFacturas([facturaVacia()]);
  }, [open]);
  const estadoQ = useQuery({
    queryKey: ["facturas-origen", origenTipo, origenId],
    queryFn: () => getFacturasOrigen({ data: { origenTipo, origenId } }),
    enabled: open,
    // Otro pago o factura puede cambiar lo que falta: siempre se revisa al abrir.
    staleTime: 0,
  });
  const estado = estadoQ.data;
  const cubierto = !!estado && facturasCubren(estado.facturado, estado.pagado + (monto || 0));
  const exige = !!estado?.requiere && !cubierto;
  const sinArchivos = facturas.every((f) => !f.pdf && !f.xml);

  return {
    estadoQ,
    facturas,
    setFacturas,
    monto,
    cubierto: !!estado?.requiere && cubierto,
    exige,
    /** Se puede registrar el pago normal. */
    listo: !!estado && (!exige || facturasListas(facturas)),
    /** Se puede ofrecer el pago urgente: se exige factura y no se ha elegido ninguna. */
    permiteUrgente: exige && sinArchivos,
    /** Lo que se enviará: nada si no se exige o si es urgente. */
    porSubir: (urgente: boolean) => (exige && !urgente ? facturas : []),
  };
}

export type ControlFacturasPago = ReturnType<typeof useFacturasPago>;

export const avisoPagoUrgente = {
  title: "¿Registrar el pago sin facturas?",
  description:
    "El pago se registrará como urgente. Recibirás una notificación cada hora, de 8:00 a.m. a 6:00 p.m., recordándote subir las facturas. Las notificaciones solo se desactivarán cuando subas los archivos requeridos: el PDF y el XML de cada factura.",
  confirmLabel: "Registrar pago urgente",
  cancelLabel: "Volver",
};
