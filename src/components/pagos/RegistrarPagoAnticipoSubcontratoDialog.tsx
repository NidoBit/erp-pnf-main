"use client";
import { useServerFn } from "@/lib/server-fn/client";
import { pagarAnticipoSubcontrato } from "@/lib/api-client/subcontratos.functions";
import { PagoAnticipoDialog } from "./PagoAnticipoDialog";

interface Props {
  subcontratoId: string;
  subcontratoNombre: string;
  contratistaNombre: string;
  folio: string | null;
  montoTotalContrato: number;
  anticipoPct: number;
  monto: number;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onSaved?: () => void;
}

export function RegistrarPagoAnticipoSubcontratoDialog({
  subcontratoId,
  subcontratoNombre,
  contratistaNombre,
  folio,
  montoTotalContrato,
  anticipoPct,
  monto,
  open,
  onOpenChange,
  onSaved,
}: Props) {
  const pagar = useServerFn(pagarAnticipoSubcontrato);
  return (
    <PagoAnticipoDialog
      tipo="subcontrato"
      nombre={subcontratoNombre}
      responsable={contratistaNombre}
      folio={folio}
      montoTotalContrato={montoTotalContrato}
      anticipoPct={anticipoPct}
      monto={monto}
      open={open}
      onOpenChange={onOpenChange}
      onSaved={onSaved}
      pagar={(datos) => pagar({ data: { subcontratoId, ...datos } })}
    />
  );
}
