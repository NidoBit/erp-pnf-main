"use client";

import { useId, useState } from "react";
import { Plus, RotateCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { leerCfdi } from "@/lib/cfdi";
import { totalFacturado } from "@/lib/facturas-pago";
import { formatMXN } from "@/lib/format";
import {
  facturaVacia,
  validarArchivo,
  type ControlFacturasPago,
  type FacturaBorrador,
} from "./useFacturasPago";

function FacturaCampos({
  numero,
  factura,
  repetida,
  onCambio,
  onQuitar,
  disabled,
}: {
  numero: number;
  factura: FacturaBorrador;
  repetida: boolean;
  onCambio: (cambios: Partial<FacturaBorrador>) => void;
  onQuitar?: () => void;
  disabled?: boolean;
}) {
  const id = useId();
  const [errorPdf, setErrorPdf] = useState<string | null>(null);
  const [errorXml, setErrorXml] = useState<string | null>(null);

  function elegirPdf(archivo: File | null) {
    const error = archivo && validarArchivo(archivo, ".pdf");
    setErrorPdf(error);
    onCambio({ pdf: error ? null : archivo });
  }

  async function elegirXml(archivo: File | null) {
    let error = archivo && validarArchivo(archivo, ".xml");
    let cfdi: FacturaBorrador["cfdi"] = null;
    if (archivo && !error) {
      try {
        cfdi = leerCfdi(await archivo.text());
      } catch (e) {
        error = (e as Error).message;
      }
    }
    setErrorXml(error);
    onCambio({ xml: error ? null : archivo, cfdi });
  }

  const errorCfdi = errorXml ?? (repetida ? "Esta factura está repetida" : null);

  return (
    <fieldset className="space-y-2 rounded-md border p-3" disabled={disabled}>
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">Factura {numero}</span>
        {onQuitar && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-7"
            aria-label={`Quitar factura ${numero}`}
            onClick={onQuitar}
          >
            <X className="size-4" />
          </Button>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor={`${id}-pdf`}>PDF</Label>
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
        <div>
          <Label htmlFor={`${id}-xml`}>XML</Label>
          <Input
            id={`${id}-xml`}
            type="file"
            accept=".xml,text/xml,application/xml"
            aria-invalid={!!errorCfdi}
            aria-describedby={errorCfdi ? `${id}-xml-error` : undefined}
            onChange={(e) => void elegirXml(e.target.files?.[0] ?? null)}
          />
          {errorCfdi && (
            <p id={`${id}-xml-error`} role="alert" className="mt-1 text-xs text-rose-600">
              {errorCfdi}
            </p>
          )}
        </div>
      </div>
      {factura.cfdi && (
        <p className="text-xs text-muted-foreground">
          {[
            factura.cfdi.serieFolio && `Folio ${factura.cfdi.serieFolio}`,
            factura.cfdi.nombreEmisor ?? factura.cfdi.rfcEmisor,
            `${formatMXN(factura.cfdi.total)}${factura.cfdi.moneda === "MXN" ? "" : ` ${factura.cfdi.moneda}`}`,
            `${factura.cfdi.conceptos.length} ${factura.cfdi.conceptos.length === 1 ? "concepto" : "conceptos"}`,
            factura.cfdi.metodoPago === "PPD" && "PPD: llevará complemento de pago",
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
    </fieldset>
  );
}

/** Lista editable de facturas, cada una con su PDF y su XML. */
export function FacturasPagoFields({
  facturas,
  onCambio,
  monto,
  disabled,
}: {
  facturas: FacturaBorrador[];
  /** Recibe un actualizador: el XML se lee de forma asíncrona. */
  onCambio: (actualizar: (actuales: FacturaBorrador[]) => FacturaBorrador[]) => void;
  /** Monto del pago, si lo hay; si las facturas suman menos se avisa, sin bloquear. */
  monto?: number;
  disabled?: boolean;
}) {
  const leidas = facturas.flatMap((f) => (f.cfdi ? [f.cfdi] : []));
  const suma = totalFacturado(leidas.map((c) => ({ uuid_fiscal: c.uuid, total: c.total })));
  const enPesos = leidas.every((c) => c.moneda === "MXN");

  return (
    <div className="space-y-2">
      {facturas.map((f, i) => (
        <FacturaCampos
          key={f.id}
          numero={i + 1}
          factura={f}
          repetida={
            !!f.cfdi && facturas.slice(0, i).some((otra) => otra.cfdi?.uuid === f.cfdi?.uuid)
          }
          disabled={disabled}
          onCambio={(cambios) =>
            onCambio((actuales) => actuales.map((x) => (x.id === f.id ? { ...x, ...cambios } : x)))
          }
          onQuitar={
            facturas.length > 1
              ? () => onCambio((actuales) => actuales.filter((x) => x.id !== f.id))
              : undefined
          }
        />
      ))}
      {leidas.length === facturas.length && enPesos && monto !== undefined && suma + 1 < monto && (
        <p role="status" className="text-xs text-amber-700">
          Las facturas suman {formatMXN(suma)}, menos que el pago de {formatMXN(monto)}. Revisa si
          falta alguna.
        </p>
      )}
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled}
        onClick={() => onCambio((actuales) => [...actuales, facturaVacia()])}
      >
        <Plus className="size-4" aria-hidden />
        Agregar otra factura
      </Button>
    </div>
  );
}

/** Sección de facturas de la ventana «Registrar pago». */
export function FacturasPagoSection({
  control,
  disabled,
}: {
  control: ControlFacturasPago;
  disabled?: boolean;
}) {
  const { estadoQ, facturas, setFacturas, monto, cubierto, exige } = control;
  if (estadoQ.isPending) {
    return <p className="text-xs text-muted-foreground">Revisando facturas…</p>;
  }
  if (!estadoQ.data) {
    return (
      <div role="alert" className="flex items-center justify-between gap-2 text-sm">
        <span>No se pudo revisar si faltan facturas.</span>
        <Button type="button" variant="ghost" size="sm" onClick={() => void estadoQ.refetch()}>
          <RotateCw className="size-4" aria-hidden />
          Reintentar
        </Button>
      </div>
    );
  }
  if (cubierto) {
    return (
      <p className="rounded-md border bg-muted/30 p-3 text-xs text-muted-foreground">
        Las facturas ya subidas ({formatMXN(estadoQ.data.facturado)}) cubren este pago. No hace
        falta adjuntar otra.
      </p>
    );
  }
  if (!exige) return null;
  return (
    <div className="space-y-2">
      <div>
        <p className="text-sm font-medium">Facturas (obligatorio)</p>
        <p className="text-xs text-muted-foreground">
          Adjunta el PDF y el XML de cada factura que ampara este pago.
        </p>
      </div>
      <FacturasPagoFields
        facturas={facturas}
        onCambio={setFacturas}
        monto={monto}
        disabled={disabled}
      />
    </div>
  );
}
