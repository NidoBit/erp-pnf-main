"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Plus, ReceiptText, RotateCw, Trash2, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useConfirm } from "@/hooks/useConfirm";
import { usePermisos } from "@/hooks/usePermisos";
import {
  asignarConceptoFactura,
  eliminarFacturaOC,
  listFacturasOC,
} from "@/lib/api-client/facturas.functions";
import { estadoComplemento, estadoFacturacion, facturadoPorInsumo } from "@/lib/facturas-pago";
import { formatMXN } from "@/lib/format";
import { toast } from "@/lib/toast";
import { AgregarComplementoDialog } from "./AgregarComplementoDialog";
import { ComplementosFactura } from "./ComplementosFactura";
import { SubirFacturasOCDialog } from "./SubirFacturasPagoDialog";
import { descargarFactura, invalidarFacturas } from "./useFacturasPago";

type DatosFacturasOC = Awaited<ReturnType<typeof listFacturasOC>>;
type FacturaOC = DatosFacturasOC["facturas"][number];

const OTRO_CARGO = "otro";

const FACTURACION = {
  sin_factura: { texto: "Sin factura", className: "bg-slate-100 text-slate-700" },
  parcial: { texto: "Factura parcial", className: "bg-amber-100 text-amber-800" },
  completa: { texto: "Facturada", className: "bg-emerald-100 text-emerald-800" },
};

/** Facturas del proveedor de una orden: archivos, conceptos y complementos de pago. */
export function FacturasOCPanel({ ocId, descripcion }: { ocId: string; descripcion: string }) {
  const puedeEditar = usePermisos().can("cxp.registrar_pago");
  const [dialogo, setDialogo] = useState<"facturas" | "complemento" | null>(null);
  const facturasQ = useQuery({
    queryKey: ["facturas-oc", ocId],
    queryFn: () => listFacturasOC({ data: { ocId } }),
  });
  const datos = facturasQ.data;

  if (facturasQ.isPending) {
    return <p className="border-t pt-3 text-xs text-muted-foreground">Cargando facturas…</p>;
  }
  if (!datos) {
    return (
      <div role="alert" className="flex items-center justify-between gap-2 border-t pt-3 text-sm">
        <span>No se pudieron cargar las facturas de la orden.</span>
        <Button variant="ghost" size="sm" onClick={() => void facturasQ.refetch()}>
          <RotateCw className="size-4" aria-hidden />
          Reintentar
        </Button>
      </div>
    );
  }

  const { facturas, items, subtotalOC } = datos;
  // Las facturas anteriores a este dato no tienen subtotal guardado.
  const facturado = facturas.reduce((s, f) => s + Number(f.subtotal ?? f.total), 0);
  const estado = estadoFacturacion(facturado, subtotalOC);
  const porInsumo = facturadoPorInsumo(facturas.flatMap((f) => f.conceptos));
  const faltantes = items.flatMap((i) => {
    const falta = i.importe - (porInsumo.get(i.insumoId) ?? 0);
    return falta > 1 ? [{ ...i, falta }] : [];
  });
  const admiteComplemento = facturas.some(
    (f) => estadoComplemento(f, f.complementos) !== "no_requiere" || f.metodo_pago === null,
  );

  return (
    <div className="space-y-2 border-t pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <p className="flex items-center gap-1 text-sm font-semibold">
            <ReceiptText className="size-4" aria-hidden /> Facturas
          </p>
          {(datos.requiere || facturas.length > 0) && (
            <Badge className={FACTURACION[estado].className}>{FACTURACION[estado].texto}</Badge>
          )}
          {facturas.length > 0 && (
            <span className="text-xs text-muted-foreground">
              {formatMXN(facturado)} de {formatMXN(subtotalOC)} antes de IVA
            </span>
          )}
        </div>
        {puedeEditar && (
          <div className="flex flex-wrap gap-2">
            {admiteComplemento && (
              <Button size="sm" variant="outline" onClick={() => setDialogo("complemento")}>
                <Plus className="size-4" aria-hidden />
                Agregar complemento
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={() => setDialogo("facturas")}>
              <Plus className="size-4" aria-hidden />
              Agregar facturas
            </Button>
          </div>
        )}
      </div>

      {facturas.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          {datos.requiere
            ? "El proveedor aún no entrega su factura. Puede ser una o varias, cada una con su PDF y su XML."
            : "Este proveedor no requiere factura."}
        </p>
      ) : (
        <ul className="divide-y rounded-md border">
          {facturas.map((f) => (
            <FacturaRenglon key={f.id} factura={f} datos={datos} puedeEditar={puedeEditar} />
          ))}
        </ul>
      )}

      {facturas.length > 0 && faltantes.length > 0 && (
        <p className="text-xs text-amber-700">
          Falta facturar o identificar:{" "}
          {faltantes.map((i) => `${i.nombre} (${formatMXN(i.falta)})`).join(", ")}.
        </p>
      )}

      {dialogo === "facturas" && (
        <SubirFacturasOCDialog
          ocId={ocId}
          descripcion={descripcion}
          onClose={() => setDialogo(null)}
        />
      )}
      {dialogo === "complemento" && <AgregarComplementoDialog onClose={() => setDialogo(null)} />}
    </div>
  );
}

function FacturaRenglon({
  factura: f,
  datos,
  puedeEditar,
}: {
  factura: FacturaOC;
  datos: DatosFacturasOC;
  puedeEditar: boolean;
}) {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const nombre = f.serie_folio ?? f.uuid_fiscal.slice(0, 8);
  const otroEmisor = !!datos.rfcProveedor && datos.rfcProveedor !== f.rfc_emisor;

  const quitar = useMutation({
    mutationFn: () => eliminarFacturaOC({ data: { facturaId: f.id } }),
    onSuccess: () => {
      toast.success("Factura quitada");
      invalidarFacturas(qc);
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const asignar = useMutation({
    mutationFn: (v: { conceptoId: string; insumoId: string | null }) =>
      asignarConceptoFactura({ data: v }),
    onSettled: () => qc.invalidateQueries({ queryKey: ["facturas-oc"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <li className="p-3 text-sm">
      <Collapsible className="space-y-2">
        <div className="flex items-start gap-3">
          <div className="flex min-h-7 min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-medium" title={f.uuid_fiscal}>
              {nombre}
            </span>
            <span className="tabular-nums">
              {formatMXN(Number(f.total))}
              {f.moneda !== "MXN" && ` ${f.moneda}`}
            </span>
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
            {f.conceptos.length > 0 && (
              <CollapsibleTrigger asChild>
                <Button size="sm" variant="ghost" className="group h-7 px-2 text-xs">
                  {f.conceptos.length} {f.conceptos.length === 1 ? "concepto" : "conceptos"}
                  <ChevronDown
                    className="size-3.5 transition-transform group-data-[state=open]:rotate-180"
                    aria-hidden
                  />
                </Button>
              </CollapsibleTrigger>
            )}
            <ComplementosFactura factura={f} pagada={datos.pagado > 0} />
          </div>
          {puedeEditar && f.removible && (
            <Button
              size="icon"
              variant="ghost"
              className="size-7 shrink-0"
              aria-label={`Quitar factura ${nombre}`}
              disabled={quitar.isPending}
              onClick={async () => {
                const confirmado = await confirm({
                  title: "¿Quitar esta factura?",
                  description: "Se borrarán su PDF y su XML de la orden de compra.",
                  confirmLabel: "Quitar factura",
                  destructive: true,
                });
                if (confirmado) quitar.mutate();
              }}
            >
              <Trash2 className="size-4 text-rose-600" />
            </Button>
          )}
        </div>
        {otroEmisor && (
          <p className="flex items-center gap-1 text-xs text-amber-700">
            <TriangleAlert className="size-3.5 shrink-0" aria-hidden />
            La emitió {f.nombre_emisor ?? f.rfc_emisor} ({f.rfc_emisor}), con un RFC distinto al del
            proveedor de la orden.
          </p>
        )}
        <CollapsibleContent>
          <ul className="space-y-2 rounded-md bg-muted/40 p-3">
            {f.conceptos.map((c) => (
              <li
                key={c.id}
                className="grid items-center gap-x-3 gap-y-1 sm:grid-cols-[minmax(0,1fr)_auto_16rem]"
              >
                <span className="text-xs">
                  {c.descripcion}
                  <span className="block text-muted-foreground">
                    {Number(c.cantidad)} {c.unidad} × {formatMXN(Number(c.valor_unitario))}
                  </span>
                </span>
                <span className="text-xs tabular-nums sm:text-right">
                  {formatMXN(Number(c.importe))}
                </span>
                <Select
                  value={c.insumo_id ?? OTRO_CARGO}
                  disabled={!puedeEditar || asignar.isPending}
                  onValueChange={(v) =>
                    asignar.mutate({ conceptoId: c.id, insumoId: v === OTRO_CARGO ? null : v })
                  }
                >
                  <SelectTrigger
                    className="h-8 text-xs"
                    aria-label={`Insumo de la orden que cobra ${c.descripcion}`}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={OTRO_CARGO}>Otro cargo o sin identificar</SelectItem>
                    {datos.items.map((i) => (
                      <SelectItem key={i.insumoId} value={i.insumoId}>
                        {i.nombre}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </li>
            ))}
          </ul>
        </CollapsibleContent>
      </Collapsible>
    </li>
  );
}
