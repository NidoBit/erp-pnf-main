"use client";

import { useState, useMemo, useEffect, useId, useRef } from "react";
import { useServerFn } from "@/lib/server-fn/client";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { crearDestajo } from "@/lib/api-client/destajos.functions";
import { listTrabajadores } from "@/lib/api-client/trabajadores.functions";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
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
import { Switch } from "@/components/ui/switch";
import { toast } from "@/lib/toast";
import { TrabajadorFormDialog } from "@/components/trabajadores/TrabajadorFormDialog";
import { useEffectiveRoles } from "@/stores/auth";

export function NuevoDestajoDialog({
  obraId,
  onClose,
  onCreated,
}: {
  obraId: string;
  onClose: () => void;
  onCreated: (destajoId: string) => void;
}) {
  const fieldId = useId();
  const roles = useEffectiveRoles();
  const canManage = roles.includes("director") || roles.includes("administrativo");

  const fetchTrabs = useServerFn(listTrabajadores);
  const trabsQ = useQuery({
    queryKey: ["trabajadores-lista"],
    queryFn: () => fetchTrabs({ data: {} }),
  });

  const trabajadores = useMemo(() => {
    const arr = (trabsQ.data ?? []) as Array<{
      id: string;
      nombre_completo: string;
      puesto: string | null;
      estatus_autorizacion: string;
    }>;
    return arr.filter((t) => t.estatus_autorizacion === "autorizado");
  }, [trabsQ.data]);

  const [destajistaId, setDestajistaId] = useState<string>("");
  const [nombre, setNombre] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [anticipoOn, setAnticipoOn] = useState(false);
  const [anticipoPct, setAnticipoPct] = useState<string>("");
  const [fondoOn, setFondoOn] = useState(false);
  const [fondoPct, setFondoPct] = useState<string>("");
  const [nuevoTrabajadorOpen, setNuevoTrabajadorOpen] = useState(false);
  const idsPreviosRef = useRef<Set<string> | null>(null);

  // Detecta un trabajador recién creado y lo pre-selecciona (solo si el usuario puede autorizar altas).
  useEffect(() => {
    const idsActuales = new Set<string>(trabajadores.map((t) => t.id));
    if (idsPreviosRef.current === null) {
      idsPreviosRef.current = idsActuales;
      return;
    }
    if (canManage) {
      const nuevos = trabajadores.filter((t) => !idsPreviosRef.current!.has(t.id));
      if (nuevos.length > 0) {
        setDestajistaId((prev) => (prev ? prev : nuevos[0].id));
      }
    }
    idsPreviosRef.current = idsActuales;
  }, [trabajadores, canManage]);

  const crear = useServerFn(crearDestajo);
  const m = useMutation({
    mutationFn: crear,
    onSuccess: (res) => {
      toast.success("Destajo creado");
      onCreated(res.id);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nuevo destajo</DialogTitle>
          <DialogDescription>
            Crea el destajo y captura su presupuesto. Quedará en borrador hasta que el supervisor lo
            autorice.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label htmlFor={`${fieldId}-destajista`}>Destajista</Label>
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <Select value={destajistaId} onValueChange={setDestajistaId}>
                  <SelectTrigger id={`${fieldId}-destajista`}>
                    <SelectValue
                      placeholder={trabsQ.isLoading ? "Cargando…" : "Selecciona un trabajador"}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {trabajadores.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.nombre_completo}
                        {t.puesto ? ` · ${t.puesto}` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setNuevoTrabajadorOpen(true)}
              >
                <Plus className="size-4 mr-1" />
                {canManage ? "Nuevo" : "Solicitar alta"}
              </Button>
            </div>
            {trabajadores.length === 0 && !trabsQ.isLoading && (
              <p className="text-xs text-muted-foreground mt-1">
                No hay trabajadores autorizados disponibles.
              </p>
            )}
          </div>
          <div>
            <Label htmlFor={`${fieldId}-nombre`}>Nombre del destajo</Label>
            <Input
              id={`${fieldId}-nombre`}
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej. Albañilería planta baja"
            />
          </div>
          <div>
            <Label htmlFor={`${fieldId}-descripcion`}>Descripción (opcional)</Label>
            <Textarea
              id={`${fieldId}-descripcion`}
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Alcance general del destajo…"
            />
          </div>

          <div className="border-t pt-3 space-y-3">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">
              Términos económicos
            </p>

            <div className="flex items-start gap-3">
              <Switch id={`${fieldId}-anticipo`} checked={anticipoOn} onCheckedChange={setAnticipoOn} className="mt-1" />
              <div className="flex-1">
                <Label htmlFor={`${fieldId}-anticipo`} className="text-sm">Requiere anticipo</Label>
                <p className="text-xs text-muted-foreground">
                  Se amortizará proporcionalmente al avance de cada estimación.
                </p>
                {anticipoOn && (
                  <div className="mt-2 flex items-center gap-2">
                    <Input
                      aria-label="Porcentaje de anticipo"
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min={0}
                      max={100}
                      value={anticipoPct}
                      onChange={(e) => setAnticipoPct(e.target.value)}
                      placeholder="Ej. 20"
                      className="w-24"
                    />
                    <span className="text-sm text-muted-foreground">% del contrato</span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Switch id={`${fieldId}-fondo`} checked={fondoOn} onCheckedChange={setFondoOn} className="mt-1" />
              <div className="flex-1">
                <Label htmlFor={`${fieldId}-fondo`} className="text-sm">Aplicar fondo de garantía</Label>
                <p className="text-xs text-muted-foreground">
                  Se retendrá este % de cada estimación; podrás liberarlo parcialmente.
                </p>
                {fondoOn && (
                  <div className="mt-2 flex items-center gap-2">
                    <Input
                      aria-label="Porcentaje de fondo de garantía"
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min={0}
                      max={100}
                      value={fondoPct}
                      onChange={(e) => setFondoPct(e.target.value)}
                      placeholder="Ej. 5"
                      className="w-24"
                    />
                    <span className="text-sm text-muted-foreground">% por estimación</span>
                  </div>
                )}
              </div>
            </div>

            <p className="text-xs text-muted-foreground">
              El monto del anticipo se calculará al autorizar el presupuesto base.
            </p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            disabled={m.isPending || !destajistaId || !nombre.trim()}
            onClick={() =>
              m.mutate({
                data: {
                  obraId,
                  destajistaId,
                  nombre: nombre.trim(),
                  descripcion: descripcion.trim() || undefined,
                  anticipoPct: anticipoOn ? Number(anticipoPct || 0) : 0,
                  fondoGarantiaPct: fondoOn ? Number(fondoPct || 0) : 0,
                },
              })
            }
          >
            {m.isPending ? "Creando…" : "Crear destajo"}
          </Button>
        </DialogFooter>
      </DialogContent>
      {nuevoTrabajadorOpen && (
        <TrabajadorFormDialog
          open
          canManage={canManage}
          obraId={obraId}
          onClose={() => {
            setNuevoTrabajadorOpen(false);
            trabsQ.refetch();
          }}
        />
      )}
    </Dialog>
  );
}
