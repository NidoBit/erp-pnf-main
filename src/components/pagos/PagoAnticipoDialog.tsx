"use client";

import { useId, useMemo, useState } from "react";
import { useServerFn } from "@/lib/server-fn/client";
import { useQuery, useMutation } from "@tanstack/react-query";
import { toast } from "@/lib/toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { listCuentas } from "@/lib/api-client/cuentas.functions";
import { formatMXN } from "@/lib/format";

type Cuenta = {
  id: string;
  nombre: string;
  tipo: "bancaria" | "caja_fuerte";
  banco: string | null;
  saldo_actual: number;
  activa: boolean;
};

type Metodo = "efectivo" | "transferencia" | "cheque";

export type DatosPagoAnticipo = {
  cuentaId: string;
  monto: number;
  metodo: Metodo;
  fecha: string;
  referencia?: string;
  notas?: string;
};
export interface PagoAnticipoProps {
  nombre: string;
  responsable: string;
  tipo: "destajo" | "subcontrato";
  folio: string | null;
  montoTotalContrato: number;
  anticipoPct: number;
  monto: number;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onSaved?: () => void;
  pagar: (datos: DatosPagoAnticipo) => Promise<unknown>;
}

export function PagoAnticipoDialog({
  nombre,
  responsable,
  tipo,
  folio,
  montoTotalContrato,
  anticipoPct,
  monto,
  open,
  onOpenChange,
  onSaved,
  pagar,
}: PagoAnticipoProps) {
  const fieldId = useId();
  const hoy = new Date().toISOString().slice(0, 10);
  const fetchCuentas = useServerFn(listCuentas);

  const cuentasQ = useQuery({
    queryKey: ["cuentas-activas"],
    queryFn: () => fetchCuentas(),
    enabled: open,
  });

  const cuentas: Cuenta[] = useMemo(
    () => ((cuentasQ.data ?? []) as unknown as Cuenta[]).filter((c) => c.activa),
    [cuentasQ.data],
  );

  const [cuentaId, setCuentaId] = useState<string>("");
  const [metodo, setMetodo] = useState<Metodo>("transferencia");
  const [fecha, setFecha] = useState<string>(hoy);
  const [referencia, setReferencia] = useState<string>("");
  const [notas, setNotas] = useState<string>("");

  const cuentaSel = cuentas.find((c) => c.id === cuentaId);

  const handleCuentaChange = (id: string) => {
    setCuentaId(id);
    const c = cuentas.find((x) => x.id === id);
    if (c?.tipo === "caja_fuerte") setMetodo("efectivo");
    else if (c?.tipo === "bancaria" && metodo === "efectivo") setMetodo("transferencia");
  };

  const excedeCuenta = cuentaSel ? monto > Number(cuentaSel.saldo_actual) + 0.001 : false;
  const disabled = !cuentaId || excedeCuenta || !fecha;

  const m = useMutation({
    mutationFn: () =>
      pagar({
        cuentaId,
        monto,
        metodo,
        fecha,
        referencia: referencia.trim() || undefined,
        notas: notas.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success("Anticipo pagado");
      onSaved?.();
      onOpenChange(false);
      setCuentaId("");
      setReferencia("");
      setNotas("");
      setFecha(hoy);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const fechaHoyTxt = new Date().toLocaleDateString("es-MX", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Pago de anticipo de {tipo}</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <div className="rounded-md border bg-muted/30 p-3 text-sm space-y-2">
            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">
                {tipo === "destajo" ? "Destajo" : "Subcontrato"}
              </span>
              <span className="font-medium text-right">{nombre || "—"}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">
                {tipo === "destajo" ? "Destajista" : "Contratista"}
              </span>
              <span className="font-medium text-right">{responsable || "—"}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">Monto total del contrato autorizado</span>
              <span className="font-medium text-right">{formatMXN(montoTotalContrato)}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">% de anticipo autorizado</span>
              <span className="font-medium text-right">{Number(anticipoPct).toFixed(2)}%</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">Fecha</span>
              <span className="font-medium text-right">{fechaHoyTxt}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">Folio</span>
              <span className="font-medium text-right">{folio ?? "—"}</span>
            </div>
            <div className="flex justify-between gap-3 border-t pt-2">
              <span className="text-muted-foreground">Monto del anticipo</span>
              <span className="font-semibold text-right">{formatMXN(monto)}</span>
            </div>
          </div>

          <div>
            <Label htmlFor={`${fieldId}-campo-1`}>Cuenta</Label>
            <Select value={cuentaId} onValueChange={handleCuentaChange}>
              <SelectTrigger id={`${fieldId}-campo-1`}>
                <SelectValue placeholder="Selecciona una cuenta…" />
              </SelectTrigger>
              <SelectContent>
                {cuentas.length === 0 && (
                  <div className="px-2 py-1.5 text-sm text-muted-foreground">
                    No hay cuentas activas
                  </div>
                )}
                {cuentas.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.nombre} · {c.tipo === "bancaria" ? (c.banco ?? "Banco") : "Caja fuerte"} ·{" "}
                    {formatMXN(Number(c.saldo_actual))}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {cuentaSel && excedeCuenta && (
              <p className="text-xs text-rose-600 mt-1">
                El monto excede el saldo disponible ({formatMXN(Number(cuentaSel.saldo_actual))})
              </p>
            )}
          </div>

          {cuentaSel && (
            <div>
              <Label id={`${fieldId}-metodo`}>Método de pago</Label>
              <RadioGroup
                aria-labelledby={`${fieldId}-metodo`}
                value={metodo}
                onValueChange={(v) => setMetodo(v as Metodo)}
                className="flex gap-4 mt-2"
              >
                {cuentaSel.tipo === "caja_fuerte" ? (
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="efectivo" id={`${fieldId}-ef`} />
                    <Label htmlFor={`${fieldId}-ef`} className="font-normal">
                      Efectivo
                    </Label>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-2">
                      <RadioGroupItem value="transferencia" id={`${fieldId}-tr`} />
                      <Label htmlFor={`${fieldId}-tr`} className="font-normal">
                        Transferencia
                      </Label>
                    </div>
                    <div className="flex items-center gap-2">
                      <RadioGroupItem value="cheque" id={`${fieldId}-ch`} />
                      <Label htmlFor={`${fieldId}-ch`} className="font-normal">
                        Cheque
                      </Label>
                    </div>
                  </>
                )}
              </RadioGroup>
            </div>
          )}

          <div>
            <Label htmlFor={`${fieldId}-campo-2`}>Notas (opcional)</Label>
            <Textarea
              id={`${fieldId}-campo-2`}
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              rows={2}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button disabled={disabled || m.isPending} onClick={() => m.mutate()}>
            {m.isPending ? "Guardando…" : "Registrar pago"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
