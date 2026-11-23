"use client";

import { useId, useMemo, useState } from "react";
import { useServerFn } from "@/lib/server-fn/client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PackagePlus } from "lucide-react";
import { crearSolicitudRenta } from "@/lib/api-client/rentas.functions";
import { listInsumos, listCategorias, listUnidades } from "@/lib/api-client/insumos.functions";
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
import { toast } from "@/lib/toast";
import { SolicitarInsumoRapidoDialog } from "@/components/insumos/SolicitarInsumoRapidoDialog";
import { useEffectiveRoles, isDirector as checkDirector } from "@/stores/auth";

export function NuevaRentaDialog({
  obraId,
  onClose,
  onCreated,
}: {
  obraId: string;
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const fieldId = useId();
  const [insumoId, setInsumoId] = useState<string>("");
  const [cantidad, setCantidad] = useState("1");
  const [descripcion, setDescripcion] = useState("");
  const [fechaEstimada, setFechaEstimada] = useState("");
  const [periodicidad, setPeriodicidad] = useState<string>("");
  const [periodos, setPeriodos] = useState("");
  const [diasAviso, setDiasAviso] = useState("3");

  const periodoLabel =
    periodicidad === "diaria"
      ? "días"
      : periodicidad === "semanal"
        ? "semanas"
        : periodicidad === "quincenal"
          ? "quincenas"
          : periodicidad === "mensual"
            ? "meses"
            : "periodos";

  const qc = useQueryClient();
  const listFn = useServerFn(listInsumos);
  const insumosQ = useQuery({
    queryKey: ["insumos-renta"],
    queryFn: () => listFn({ data: { estatus: "autorizado", soloRenta: true } }),
  });
  const insumos = useMemo(
    () => (insumosQ.data ?? []).slice().sort((a: any, b: any) => a.nombre.localeCompare(b.nombre)),
    [insumosQ.data],
  );

  const fetchCategorias = useServerFn(listCategorias);
  const categoriasQ = useQuery({
    queryKey: ["insumo-categorias"],
    queryFn: () => fetchCategorias(),
  });
  const categorias = (categoriasQ.data ?? []) as Array<{ id: string; nombre: string }>;
  const fetchUnidades = useServerFn(listUnidades);
  const unidadesQ = useQuery({ queryKey: ["insumo-unidades"], queryFn: () => fetchUnidades() });
  const unidades = (unidadesQ.data ?? []) as Array<{ id: string; codigo: string; nombre?: string }>;

  const roles = useEffectiveRoles();
  const isDirector = checkDirector(roles);
  const [solicitarOpen, setSolicitarOpen] = useState(false);

  const crear = useServerFn(crearSolicitudRenta);
  const m = useMutation({
    mutationFn: crear,
    onSuccess: (res) => {
      toast.success("Solicitud enviada");
      onCreated(res.id);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const submit = () =>
    m.mutate({
      data: {
        obraId,
        insumoId,
        cantidad: Number(cantidad),
        descripcion: descripcion.trim() || undefined,
        fechaEstimadaInicio: fechaEstimada || undefined,
        periodicidadSugerida: (periodicidad || undefined) as any,
        periodosEstimados: periodos && Number(periodos) > 0 ? Number(periodos) : undefined,
        diasAvisoVencimiento: Number(diasAviso) || 3,
      },
    });

  const sinInsumos = !insumosQ.isLoading && insumos.length === 0;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="!h-auto">
        <DialogHeader>
          <DialogTitle>Nueva solicitud de renta</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <div className="flex items-center justify-between">
              <Label htmlFor={`${fieldId}-1`}>Equipo</Label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs"
                onClick={() => setSolicitarOpen(true)}
              >
                <PackagePlus className="size-3.5 mr-1" />
                {isDirector ? "Nuevo insumo" : "Solicitar insumo"}
              </Button>
            </div>

            <Select value={insumoId} onValueChange={setInsumoId} disabled={sinInsumos}>
              <SelectTrigger id={`${fieldId}-1`}>
                <SelectValue
                  placeholder={
                    insumosQ.isLoading
                      ? "Cargando…"
                      : sinInsumos
                        ? "Sin equipos disponibles para renta"
                        : "Selecciona un equipo del catálogo"
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {insumos.map((i: any) => (
                  <SelectItem key={i.id} value={i.id}>
                    {i.codigo ? `${i.codigo} — ` : ""}
                    {i.nombre} ({i.unidad})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {sinInsumos && (
              <p className="text-[11px] text-muted-foreground mt-1">
                Pídele al Director que marque insumos como "Disponible para rentas" en el catálogo.
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor={`${fieldId}-2`}>Cantidad</Label>
              <Input id={`${fieldId}-2`}
                type="number"
                min="1"
                value={cantidad}
                onChange={(e) => setCantidad(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor={`${fieldId}-3`}>Periodicidad sugerida</Label>
              <Select value={periodicidad} onValueChange={setPeriodicidad}>
                <SelectTrigger id={`${fieldId}-3`}>
                  <SelectValue placeholder="—" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="diaria">Diaria</SelectItem>
                  <SelectItem value="semanal">Semanal</SelectItem>
                  <SelectItem value="quincenal">Quincenal</SelectItem>
                  <SelectItem value="mensual">Mensual</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor={`${fieldId}-4`}>Cantidad de periodos a ocupar</Label>
              <div className="relative">
                <Input id={`${fieldId}-4`}
                  type="number"
                  min="0"
                  step="0.5"
                  value={periodos}
                  disabled={!periodicidad}
                  placeholder={periodicidad ? `Ej. 3 ${periodoLabel}` : "Elige periodicidad"}
                  onChange={(e) => setPeriodos(e.target.value)}
                />
              </div>
              {periodicidad && periodos && Number(periodos) > 0 && (
                <p className="text-[11px] text-muted-foreground mt-1">
                  ≈ {periodos} {periodoLabel}
                </p>
              )}
            </div>
            <div>
              <Label htmlFor={`${fieldId}-5`}>Fecha estimada de inicio</Label>
              <Input id={`${fieldId}-5`}
                type="date"
                value={fechaEstimada}
                onChange={(e) => setFechaEstimada(e.target.value)}
              />
            </div>
          </div>
          <div>
            <Label htmlFor={`${fieldId}-6`}>Días de aviso antes de vencer</Label>
            <Input id={`${fieldId}-6`}
              type="number"
              min="0"
              max="60"
              value={diasAviso}
              onChange={(e) => setDiasAviso(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor={`${fieldId}-7`}>Notas (opcional)</Label>
            <Textarea id={`${fieldId}-7`}
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Detalles, marca/modelo preferido, condiciones…"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            disabled={m.isPending || !insumoId || Number(cantidad) <= 0}
            onClick={() => submit()}
          >
            {m.isPending ? "Enviando…" : "Enviar solicitud"}
          </Button>
        </DialogFooter>
      </DialogContent>
      <SolicitarInsumoRapidoDialog
        open={solicitarOpen}
        onOpenChange={setSolicitarOpen}
        categorias={categorias}
        unidades={unidades}
        isDirector={isDirector}
        disponibleRenta={true}
        onCreated={(newId) => {
          qc.invalidateQueries({ queryKey: ["insumos-renta"] });
          qc.invalidateQueries({ queryKey: ["insumos"] });
          if (newId) setInsumoId(newId);
          setSolicitarOpen(false);
        }}
      />
    </Dialog>
  );
}
