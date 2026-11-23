"use client";

import { useId, useState } from "react";
import { useServerFn } from "@/lib/server-fn/client";
import { useMutation } from "@tanstack/react-query";
import { registrarEvento } from "@/lib/api-client/rentas.functions";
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
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/lib/toast";

export function RegistrarEventoDialog({
  rentaId,
  onClose,
  onSaved,
}: {
  rentaId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const fieldId = useId();
  const hoy = new Date().toISOString().slice(0, 10);
  const [tipo, setTipo] = useState<"averia" | "inactividad" | "nota">("averia");
  const [fechaInicio, setFechaInicio] = useState(hoy);
  const [fechaFin, setFechaFin] = useState("");
  const [descripcion, setDescripcion] = useState("");

  const fn = useServerFn(registrarEvento);
  const m = useMutation({
    mutationFn: fn,
    onSuccess: () => {
      toast.success("Evento registrado");
      onSaved();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Registrar evento de bitácora</DialogTitle>
          <DialogDescription>
            Sirve como soporte para reclamar al proveedor. No descuenta el cobro automáticamente.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label htmlFor={`${fieldId}-1`}>Tipo</Label>
            <Select value={tipo} onValueChange={(v) => setTipo(v as any)}>
              <SelectTrigger id={`${fieldId}-1`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="averia">Avería</SelectItem>
                <SelectItem value="inactividad">Inactividad</SelectItem>
                <SelectItem value="nota">Nota</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor={`${fieldId}-2`}>Desde</Label>
              <Input id={`${fieldId}-2`}
                type="date"
                value={fechaInicio}
                onChange={(e) => setFechaInicio(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor={`${fieldId}-3`}>Hasta (opcional)</Label>
              <Input id={`${fieldId}-3`} type="date" value={fechaFin} onChange={(e) => setFechaFin(e.target.value)} />
            </div>
          </div>
          <div>
            <Label htmlFor={`${fieldId}-4`}>Descripción</Label>
            <Textarea id={`${fieldId}-4`}
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Qué pasó, cómo afectó, observaciones…"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            disabled={m.isPending || !descripcion.trim() || !fechaInicio}
            onClick={() =>
              m.mutate({
                data: {
                  rentaId,
                  tipo,
                  fechaInicio,
                  fechaFin: fechaFin || undefined,
                  descripcion: descripcion.trim(),
                },
              })
            }
          >
            {m.isPending ? "Guardando…" : "Registrar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
