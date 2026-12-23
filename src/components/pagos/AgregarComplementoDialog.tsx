"use client";

import { useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { agregarComplementoPago } from "@/lib/api-client/facturas.functions";
import { leerComplementoPago, type DatosComplementoPago } from "@/lib/cfdi";
import { formatFechaCivil } from "@/lib/fecha-civil";
import { formatMXN } from "@/lib/format";
import { toast } from "@/lib/toast";
import { conArchivosSubidos, invalidarFacturas, validarArchivo } from "./useFacturasPago";

/** Sube un complemento de pago (REP). Las facturas que paga se leen de su XML. */
export function AgregarComplementoDialog({ onClose }: { onClose: () => void }) {
  const id = useId();
  const qc = useQueryClient();
  const [xml, setXml] = useState<{ archivo: File; datos: DatosComplementoPago } | null>(null);
  const [pdf, setPdf] = useState<File | null>(null);
  const [errorXml, setErrorXml] = useState<string | null>(null);
  const [errorPdf, setErrorPdf] = useState<string | null>(null);

  async function elegirXml(archivo: File | null) {
    let error = archivo && validarArchivo(archivo, ".xml");
    let datos: DatosComplementoPago | null = null;
    if (archivo && !error) {
      try {
        datos = leerComplementoPago(await archivo.text());
      } catch (e) {
        error = (e as Error).message;
      }
    }
    setErrorXml(error);
    setXml(archivo && datos ? { archivo, datos } : null);
  }

  function elegirPdf(archivo: File | null) {
    const error = archivo && validarArchivo(archivo, ".pdf");
    setErrorPdf(error);
    setPdf(error ? null : archivo);
  }

  const m = useMutation({
    mutationFn: ({ archivo }: { archivo: File }) =>
      conArchivosSubidos(async (subir) =>
        agregarComplementoPago({
          data: {
            xmlPath: await subir(archivo, "xml"),
            xmlNombre: archivo.name,
            ...(pdf ? { pdfPath: await subir(pdf, "pdf"), pdfNombre: pdf.name } : {}),
          },
        }),
      ),
    onSuccess: ({ facturas }) => {
      toast.success(
        `Complemento guardado y ligado a ${facturas} ${facturas === 1 ? "factura" : "facturas"}`,
      );
      invalidarFacturas(qc);
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && !m.isPending && onClose()}>
      <DialogContent className="!h-auto !max-w-lg">
        <DialogHeader>
          <DialogTitle>Agregar complemento de pago</DialogTitle>
          <DialogDescription>
            Se liga solo a las facturas que menciona el XML; uno mismo puede pagar varias.
          </DialogDescription>
        </DialogHeader>
        <fieldset disabled={m.isPending} className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor={`${id}-xml`}>XML</Label>
            <Input
              id={`${id}-xml`}
              type="file"
              accept=".xml,text/xml,application/xml"
              aria-invalid={!!errorXml}
              aria-describedby={errorXml ? `${id}-xml-error` : undefined}
              onChange={(e) => void elegirXml(e.target.files?.[0] ?? null)}
            />
            {errorXml && (
              <p id={`${id}-xml-error`} role="alert" className="mt-1 text-xs text-rose-600">
                {errorXml}
              </p>
            )}
          </div>
          <div>
            <Label htmlFor={`${id}-pdf`}>PDF (opcional)</Label>
            <Input
              id={`${id}-pdf`}
              type="file"
              accept=".pdf,application/pdf"
              aria-invalid={!!errorPdf}
              aria-describedby={errorPdf ? `${id}-pdf-error` : undefined}
              onChange={(e) => elegirPdf(e.target.files?.[0] ?? null)}
            />
            {errorPdf && (
              <p id={`${id}-pdf-error`} role="alert" className="mt-1 text-xs text-rose-600">
                {errorPdf}
              </p>
            )}
          </div>
        </fieldset>
        {xml && (
          <div className="rounded-md border bg-muted/30 p-3 text-xs">
            <p className="font-medium">
              {xml.datos.nombreEmisor ?? xml.datos.rfcEmisor} · pago del{" "}
              {formatFechaCivil(xml.datos.fechaPago)}
            </p>
            <ul className="mt-1 space-y-0.5 text-muted-foreground">
              {xml.datos.documentos.map((d, i) => (
                <li key={i}>
                  Factura {d.facturaUuid.slice(0, 8)}
                  {d.parcialidad !== null && ` · parcialidad ${d.parcialidad}`} ·{" "}
                  {formatMXN(d.importePagado)}
                  {d.saldoInsoluto !== null && ` · queda por pagar ${formatMXN(d.saldoInsoluto)}`}
                </li>
              ))}
            </ul>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" disabled={m.isPending} onClick={onClose}>
            Cancelar
          </Button>
          <Button disabled={!xml || !!errorPdf || m.isPending} onClick={() => xml && m.mutate(xml)}>
            {m.isPending ? "Guardando…" : "Guardar complemento"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
