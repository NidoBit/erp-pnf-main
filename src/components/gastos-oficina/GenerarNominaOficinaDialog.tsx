"use client";

import { useId, useState } from "react";
import { useServerFn } from "@/lib/server-fn/client";
import { toast } from "@/lib/toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { generarNominaOficinaDelPeriodo } from "@/lib/api-client/gastos-oficina.functions";

type Props = {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onGenerated: () => void;
};

export function GenerarNominaOficinaDialog({ open, onOpenChange, onGenerated }: Props) {
  const fieldId = useId();
  const generar = useServerFn(generarNominaOficinaDelPeriodo);
  const [inicio, setInicio] = useState<string>("");
  const [fin, setFin] = useState<string>("");
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!inicio || !fin) return toast.error("Indica las fechas del periodo");
    if (fin < inicio) return toast.error("La fecha final debe ser posterior");
    setSaving(true);
    try {
      const res = await generar({
        data: { periodicidad: "semanal", periodoInicio: inicio, periodoFin: fin },
      });
      toast.success(`Generados ${res.creados} de ${res.total} (omitidos: ${res.omitidos})`);
      onGenerated();
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e.message ?? "Error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Generar nómina semanal</DialogTitle>
          <DialogDescription>
            Crea una solicitud por cada trabajador de oficina para la semana indicada. Los
            duplicados del mismo periodo se omiten.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor={`${fieldId}-inicio`}>Inicio</Label>
              <Input id={`${fieldId}-inicio`} type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} />
            </div>
            <div>
              <Label htmlFor={`${fieldId}-fin`}>Fin</Label>
              <Input id={`${fieldId}-fin`} type="date" value={fin} onChange={(e) => setFin(e.target.value)} />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={submit} disabled={saving}>
            {saving ? "Generando…" : "Generar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
