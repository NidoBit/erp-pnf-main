"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/hooks/useConfirm";
import { usePermisos } from "@/hooks/usePermisos";
import { eliminarComplementoPago } from "@/lib/api-client/facturas.functions";
import {
  estadoComplemento,
  type ComplementoFactura,
  type EstadoComplemento,
} from "@/lib/facturas-pago";
import { formatFechaCivil } from "@/lib/fecha-civil";
import { formatMXN } from "@/lib/format";
import { toast } from "@/lib/toast";
import { descargarFactura, invalidarFacturas } from "./useFacturasPago";

const ESTADO: Record<
  Exclude<EstadoComplemento, "no_requiere">,
  { texto: string; className: string }
> = {
  falta: { texto: "Falta complemento de pago", className: "bg-amber-100 text-amber-800" },
  parcial: { texto: "Complemento parcial", className: "bg-amber-100 text-amber-800" },
  completo: { texto: "Complemento completo", className: "bg-emerald-100 text-emerald-800" },
};

/** Estado y archivos de los complementos de pago de una factura. */
export function ComplementosFactura({
  factura,
  pagada = true,
}: {
  factura: { metodo_pago: string | null; total: number; complementos: ComplementoFactura[] };
  /** Sin pagos todavía no se le puede pedir el complemento al proveedor. */
  pagada?: boolean;
}) {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const puedeQuitar = usePermisos().can("cxp.registrar_pago");
  const quitar = useMutation({
    mutationFn: (complementoId: string) => eliminarComplementoPago({ data: { complementoId } }),
    onSuccess: () => {
      toast.success("Complemento quitado");
      invalidarFacturas(qc);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const estado = estadoComplemento(factura, factura.complementos);
  if (estado === "no_requiere") return null;
  const { texto, className } = ESTADO[estado];
  return (
    <>
      {estado === "falta" && !pagada ? (
        <span className="text-xs text-muted-foreground">Llevará complemento al pagarse</span>
      ) : (
        <Badge className={className}>{texto}</Badge>
      )}
      {factura.complementos.length > 0 && (
        <ul className="basis-full space-y-0.5 pl-3 text-xs text-muted-foreground">
          {factura.complementos.map((c) => {
            const nombre = c.serie_folio ?? c.uuid_fiscal.slice(0, 8);
            return (
              <li key={c.id} className="flex flex-wrap items-center gap-x-2">
                <span title={c.uuid_fiscal}>
                  Complemento {nombre} · {formatFechaCivil(c.fecha_pago)} · {formatMXN(c.importe)}
                </span>
                {c.pdf_path && c.pdf_nombre && (
                  <Button
                    size="sm"
                    variant="link"
                    className="h-auto p-0 text-xs"
                    aria-label={`Descargar PDF del complemento ${nombre}`}
                    onClick={() => void descargarFactura(c.pdf_path!, c.pdf_nombre!)}
                  >
                    PDF
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="link"
                  className="h-auto p-0 text-xs"
                  aria-label={`Descargar XML del complemento ${nombre}`}
                  onClick={() => void descargarFactura(c.xml_path, c.xml_nombre)}
                >
                  XML
                </Button>
                {puedeQuitar && (
                  <Button
                    size="icon"
                    variant="ghost"
                    className="size-6"
                    aria-label={`Quitar complemento ${nombre}`}
                    disabled={quitar.isPending}
                    onClick={async () => {
                      const confirmado = await confirm({
                        title: "¿Quitar este complemento de pago?",
                        description:
                          "Se borrarán sus archivos y dejará de contar en todas las facturas que paga.",
                        confirmLabel: "Quitar complemento",
                        destructive: true,
                      });
                      if (confirmado) quitar.mutate(c.id);
                    }}
                  >
                    <X className="size-3.5" />
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
