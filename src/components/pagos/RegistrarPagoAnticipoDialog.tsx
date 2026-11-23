"use client";
import { useServerFn } from "@/lib/server-fn/client";
import { pagarAnticipoDestajo } from "@/lib/api-client/destajos.functions";
import { PagoAnticipoDialog } from "./PagoAnticipoDialog";

interface Props {
  destajoId: string;
  destajoNombre: string;
  destajistaNombre: string;
  folio: string | null;
  montoTotalContrato: number;
  anticipoPct: number;
  monto: number;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onSaved?: () => void;
}

export function RegistrarPagoAnticipoDialog({
  destajoId,
  destajoNombre,
  destajistaNombre,
  folio,
  montoTotalContrato,
  anticipoPct,
  monto,
  open,
  onOpenChange,
  onSaved,
}: Props) {
  const pagar = useServerFn(pagarAnticipoDestajo);
  return (
    <PagoAnticipoDialog
      tipo="destajo"
      nombre={destajoNombre}
      responsable={destajistaNombre}
      folio={folio}
      montoTotalContrato={montoTotalContrato}
      anticipoPct={anticipoPct}
      monto={monto}
      open={open}
      onOpenChange={onOpenChange}
      onSaved={onSaved}
      pagar={(datos) => pagar({ data: { destajoId, ...datos } })}
    />
  );
}
