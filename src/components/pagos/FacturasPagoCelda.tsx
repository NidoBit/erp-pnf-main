"use client";

import { Button } from "@/components/ui/button";
import type { ComplementoFactura } from "@/lib/facturas-pago";
import { ComplementosFactura } from "./ComplementosFactura";
import { descargarFactura } from "./useFacturasPago";

export type FacturaPago = {
  id: string;
  uuid_fiscal: string;
  serie_folio: string | null;
  nombre_emisor: string | null;
  total: number;
  metodo_pago: string | null;
  complementos: ComplementoFactura[];
  pdf_path: string;
  pdf_nombre: string;
  xml_path: string;
  xml_nombre: string;
};

/** Facturas de un pago: descarga PDF y XML, o el botón para subir las que faltan. */
export function FacturasPagoCelda({
  estatus,
  facturas,
  onSubir,
}: {
  estatus: string | null;
  facturas: FacturaPago[];
  /** Sin esta función la persona no puede subir facturas; solo ve que faltan. */
  onSubir?: () => void;
}) {
  if (estatus === "pendiente") {
    return onSubir ? (
      <Button size="sm" variant="outline" onClick={onSubir}>
        Subir facturas
      </Button>
    ) : (
      <span className="text-xs text-amber-700">Pendiente</span>
    );
  }
  if (!facturas.length) {
    return (
      <span className="text-xs text-muted-foreground">
        {estatus === "completa" ? "Cubierto con otra factura" : "—"}
      </span>
    );
  }
  return (
    <ul className="space-y-1">
      {facturas.map((f) => {
        const nombre = f.serie_folio ?? f.uuid_fiscal.slice(0, 8);
        return (
          <li key={f.id} className="flex flex-wrap items-center gap-x-2 text-xs">
            <span title={f.uuid_fiscal}>{nombre}</span>
            <Button
              size="sm"
              variant="link"
              className="h-auto p-0 text-xs"
              aria-label={`Descargar PDF de la factura ${nombre}`}
              onClick={() => void descargarFactura(f.pdf_path, f.pdf_nombre)}
            >
              PDF
            </Button>
            <Button
              size="sm"
              variant="link"
              className="h-auto p-0 text-xs"
              aria-label={`Descargar XML de la factura ${nombre}`}
              onClick={() => void descargarFactura(f.xml_path, f.xml_nombre)}
            >
              XML
            </Button>
            <ComplementosFactura factura={f} />
          </li>
        );
      })}
    </ul>
  );
}
