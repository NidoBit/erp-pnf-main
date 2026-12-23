"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { listPagosConFactura } from "@/lib/api-client/pagos.functions";
import { formatFechaCivil } from "@/lib/fecha-civil";
import { formatMXN } from "@/lib/format";
import { usePermisos } from "@/hooks/usePermisos";
import { AgregarComplementoDialog } from "./AgregarComplementoDialog";
import { FacturasPagoCelda } from "./FacturasPagoCelda";
import { SubirFacturasPagoDialog } from "./SubirFacturasPagoDialog";
import { TruncatedCell } from "./TruncatedCell";

/** Pagos que exigen factura: primero los urgentes que aún no la tienen. */
export function FacturasPagosTab({
  pagoInicial,
  onCerrarPago,
}: {
  /** Pago que se abre al llegar desde un recordatorio. */
  pagoInicial: string | null;
  onCerrarPago: () => void;
}) {
  const { can } = usePermisos();
  const puedeSubir = can("cxp.registrar_pago");
  const [pagoId, setPagoId] = useState<string | null>(pagoInicial);
  useEffect(() => {
    if (pagoInicial) setPagoId(pagoInicial);
  }, [pagoInicial]);

  const [subiendoComplemento, setSubiendoComplemento] = useState(false);

  const pagosQ = useQuery({ queryKey: ["pagos-facturas"], queryFn: () => listPagosConFactura() });
  const pagos = pagosQ.data ?? [];
  const pago = pagos.find((p) => p.id === pagoId && p.factura_estatus === "pendiente");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold">Facturas de los pagos</h3>
          <p className="text-xs text-muted-foreground">
            Los pagos urgentes sin factura generan un recordatorio cada hora, de 8:00 a.m. a 6:00
            p.m., hasta que se suban el PDF y el XML.
          </p>
        </div>
        {puedeSubir && (
          <Button size="sm" variant="outline" onClick={() => setSubiendoComplemento(true)}>
            <Plus className="size-4" aria-hidden />
            Agregar complemento de pago
          </Button>
        )}
      </div>
      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Pago</TableHead>
              <TableHead>Fecha</TableHead>
              <TableHead className="text-right">Monto</TableHead>
              <TableHead>Estatus</TableHead>
              <TableHead>Facturas</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(pagosQ.isPending || pagosQ.isError || pagos.length === 0) && (
              <TableRow>
                <TableCell colSpan={5} className="py-8 text-center text-sm text-muted-foreground">
                  {pagosQ.isPending
                    ? "Cargando…"
                    : pagosQ.isError
                      ? pagosQ.error.message
                      : "Sin pagos con factura."}
                </TableCell>
              </TableRow>
            )}
            {pagos.map((p) => (
              <TableRow key={p.id}>
                <TableCell className="max-w-[360px] font-medium">
                  <TruncatedCell>{p.concepto ?? "Pago"}</TruncatedCell>
                </TableCell>
                <TableCell className="whitespace-nowrap text-xs">
                  {formatFechaCivil(p.fecha)}
                </TableCell>
                <TableCell className="whitespace-nowrap text-right">
                  {formatMXN(Number(p.monto))}
                </TableCell>
                <TableCell>
                  <Badge
                    className={
                      p.factura_estatus === "pendiente"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-emerald-100 text-emerald-800"
                    }
                  >
                    {p.factura_estatus === "pendiente" ? "Falta factura" : "Completa"}
                  </Badge>
                </TableCell>
                <TableCell>
                  <FacturasPagoCelda
                    estatus={p.factura_estatus}
                    facturas={p.facturas}
                    onSubir={puedeSubir ? () => setPagoId(p.id) : undefined}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      {subiendoComplemento && (
        <AgregarComplementoDialog onClose={() => setSubiendoComplemento(false)} />
      )}
      {pago && puedeSubir && (
        <SubirFacturasPagoDialog
          key={pago.id}
          pago={{ ...pago, monto: Number(pago.monto) }}
          onClose={() => {
            setPagoId(null);
            onCerrarPago();
          }}
        />
      )}
    </div>
  );
}
