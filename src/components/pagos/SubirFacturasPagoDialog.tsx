"use client";

import { useState } from "react";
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
import { agregarFacturasOC } from "@/lib/api-client/facturas.functions";
import { subirFacturasPago } from "@/lib/api-client/pagos.functions";
import type { FacturaSubida } from "@/lib/facturas-pago";
import { formatMXN } from "@/lib/format";
import { toast } from "@/lib/toast";
import { FacturasPagoFields } from "./FacturasPagoFields";
import {
  conFacturasSubidas,
  facturasListas,
  facturaVacia,
  invalidarFacturas,
  type FacturaBorrador,
} from "./useFacturasPago";

function SubirFacturasDialog({
  descripcion,
  monto,
  guardar,
  mensajeExito,
  onClose,
}: {
  descripcion: string;
  monto?: number;
  guardar: (facturas: FacturaSubida[]) => Promise<unknown>;
  mensajeExito: string;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [facturas, setFacturas] = useState<FacturaBorrador[]>(() => [facturaVacia()]);
  const m = useMutation({
    mutationFn: () => conFacturasSubidas(facturas, guardar),
    onSuccess: () => {
      toast.success(mensajeExito);
      invalidarFacturas(qc);
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && !m.isPending && onClose()}>
      <DialogContent className="!h-auto !max-w-lg">
        <DialogHeader>
          <DialogTitle>Subir facturas</DialogTitle>
          <DialogDescription>{descripcion}</DialogDescription>
        </DialogHeader>
        <FacturasPagoFields
          facturas={facturas}
          onCambio={setFacturas}
          monto={monto}
          disabled={m.isPending}
        />
        <DialogFooter>
          <Button variant="outline" disabled={m.isPending} onClick={onClose}>
            Cancelar
          </Button>
          <Button disabled={!facturasListas(facturas) || m.isPending} onClick={() => m.mutate()}>
            {m.isPending ? "Guardando…" : "Guardar facturas"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Completa las facturas de un pago que se registró como urgente. */
export function SubirFacturasPagoDialog({
  pago,
  onClose,
}: {
  pago: { id: string; concepto: string | null; monto: number };
  onClose: () => void;
}) {
  return (
    <SubirFacturasDialog
      descripcion={`${pago.concepto ?? "Pago"} · ${formatMXN(pago.monto)}`}
      monto={pago.monto}
      guardar={(facturas) => subirFacturasPago({ data: { pagoId: pago.id, facturas } })}
      mensajeExito="Facturas guardadas. Ya no recibirás recordatorios de este pago"
      onClose={onClose}
    />
  );
}

/** Registra las facturas que entregó el proveedor de una orden, sin pagarla todavía. */
export function SubirFacturasOCDialog({
  ocId,
  descripcion,
  onClose,
}: {
  ocId: string;
  descripcion: string;
  onClose: () => void;
}) {
  return (
    <SubirFacturasDialog
      descripcion={descripcion}
      guardar={(facturas) => agregarFacturasOC({ data: { ocId, facturas } })}
      mensajeExito="Facturas guardadas"
      onClose={onClose}
    />
  );
}
