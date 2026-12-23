"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@/lib/server-fn/client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/lib/toast";
import { FileText, Plus, Trash2, Upload } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { capturarRespuesta } from "@/lib/api-client/solicitudes-cotizacion.functions";
import { formatCantidad, formatMXN } from "@/lib/format";
import { IVA_RATE } from "@/lib/caja-chica-utils";
import { leerCargos } from "@/lib/cotizacion-cargos";
import { conPdfCotizacion, errorPdfCotizacion } from "./pdf-cotizacion";

interface Props {
  solicitud: any;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  requisicionId: string;
}

type DraftItem = {
  insumo_id: string;
  cantidad: number;
  nombre: string;
  unidad?: string;
  precio_unitario: number;
  disponible: boolean;
  nota: string;
};

type ExtraCharge = { id: string; concepto: string; monto: number };

function newExtraId() {
  return Math.random().toString(36).slice(2, 10);
}

/** Deja solo dígitos, comas de millares y un punto decimal. */
const limpiarNumero = (texto: string) =>
  texto
    .replace(/[^\d.,]/g, "")
    .replace(/\./g, (punto, i, todo) => (todo.indexOf(".") === i ? punto : ""));

const aNumero = (texto: string) => Number(texto.replace(/,/g, "")) || 0;

/**
 * Número con comas de millares y dos decimales (1234.5 → 1,234.50). Es un campo
 * de texto porque `type="number"` no admite comas. Mientras se escribe se
 * respeta lo tecleado; al salir, lo capturado se redondea a centésimas
 * para que el importe corresponda a lo que se ve. Vacío equivale a 0.
 */
function CampoDecimal({
  valor,
  onValor,
  className = "",
  ...props
}: {
  valor: number;
  onValor: (valor: number) => void;
  className?: string;
  "aria-label": string;
}) {
  const [texto, setTexto] = useState<string | null>(null);
  return (
    <Input
      {...props}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      className={`${className} tabular-nums`}
      value={texto ?? (valor ? formatCantidad(valor) : "")}
      onChange={(e) => {
        const limpio = limpiarNumero(e.target.value);
        setTexto(limpio);
        onValor(aNumero(limpio));
      }}
      onBlur={() => {
        if (texto === null) return;
        onValor(Math.round(aNumero(texto) * 100) / 100);
        setTexto(null);
      }}
    />
  );
}

export function CapturarRespuestaDialog({ solicitud, open, onOpenChange, requisicionId }: Props) {
  const qc = useQueryClient();
  const fn = useServerFn(capturarRespuesta);
  const fileRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<DraftItem[]>([]);
  const [extras, setExtras] = useState<ExtraCharge[]>([]);
  const [pdfFile, setPdfFile] = useState<File | null>(null);

  useEffect(() => {
    if (!open) return;
    setItems(
      (solicitud.items ?? []).map((it: any) => ({
        insumo_id: it.insumo_id,
        cantidad: Number(it.cantidad),
        nombre: it.insumo?.nombre ?? "—",
        unidad: it.insumo?.unidad,
        precio_unitario: Number(it.precio_unitario ?? 0),
        disponible: it.disponible ?? true,
        nota: it.nota ?? "",
      })),
    );
    setExtras(leerCargos(solicitud.cargos).map((c) => ({ ...c, id: newExtraId() })));
    setPdfFile(null);
  }, [open, solicitud]);

  const subtotalBase = useMemo(
    () => items.reduce((s, it) => s + it.cantidad * it.precio_unitario, 0),
    [items],
  );
  const extrasTotal = useMemo(
    () => extras.reduce((s, e) => s + (Number(e.monto) || 0), 0),
    [extras],
  );
  const subtotal = subtotalBase + extrasTotal;
  const iva = subtotal * IVA_RATE;
  const total = subtotal + iva;

  const update = (idx: number, patch: Partial<DraftItem>) => {
    setItems((arr) => arr.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const addExtra = () => setExtras((arr) => [...arr, { id: newExtraId(), concepto: "", monto: 0 }]);
  const updateExtra = (id: string, patch: Partial<ExtraCharge>) =>
    setExtras((arr) => arr.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  const removeExtra = (id: string) => setExtras((arr) => arr.filter((e) => e.id !== id));

  const validExtras = extras.filter((e) => e.concepto.trim() !== "" && Number(e.monto) > 0);
  const cargoSinConcepto = extras.some((e) => e.concepto.trim() === "" && Number(e.monto) > 0);
  const faltaPdf = !pdfFile && !solicitud.pdf_path;
  const canSave =
    items.length > 0 &&
    !faltaPdf &&
    !cargoSinConcepto &&
    (validExtras.length === 0 || subtotalBase > 0);

  const mut = useMutation({
    mutationFn: async () => {
      const itemsOut = items.map((it) => ({
        insumo_id: it.insumo_id,
        cantidad: it.cantidad,
        precio_unitario: it.precio_unitario,
        disponible: it.precio_unitario > 0,
        nota: it.nota || null,
      }));

      const guardar = (pdf?: { pdfPath: string; pdfNombre: string }) =>
        fn({
          data: {
            solicitudId: solicitud.id,
            items: itemsOut,
            notas: solicitud.notas ?? null,
            cargos: validExtras.map((e) => ({
              concepto: e.concepto.trim(),
              monto: Number(e.monto),
            })),
            ...pdf,
          },
        });
      return pdfFile ? conPdfCotizacion(solicitud, pdfFile, guardar) : guardar();
    },
    onSuccess: () => {
      toast.success("Cotización registrada");
      qc.invalidateQueries({ queryKey: ["solicitudes", requisicionId] });
      qc.invalidateQueries({ queryKey: ["requisiciones"] });
      qc.invalidateQueries({ queryKey: ["pendientes"] });
      onOpenChange(false);
    },
    onError: (e: any) => toast.error(e?.message ?? "Error"),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <div className="flex items-start justify-between gap-3">
            <div>
              <DialogTitle>Cotización</DialogTitle>
              <DialogDescription>
                {solicitud.proveedor?.razon_social ?? "Proveedor"}
              </DialogDescription>
            </div>
            <div className="text-xs text-muted-foreground whitespace-nowrap mr-6">
              Folio · {solicitud.folio}
            </div>
          </div>
        </DialogHeader>

        <div className="max-h-[45vh] overflow-y-auto border rounded-md">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Insumo</TableHead>
                <TableHead className="w-28">Cantidad</TableHead>
                <TableHead className="w-40">P. Unitario</TableHead>
                <TableHead className="w-28 text-right">Importe</TableHead>
                <TableHead>Nota</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((it, idx) => {
                const importe = it.cantidad * it.precio_unitario;
                return (
                  <TableRow key={it.insumo_id}>
                    <TableCell className="text-sm">
                      {it.nombre}
                      {it.unidad && (
                        <span className="text-muted-foreground ml-1">({it.unidad})</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <CampoDecimal
                        aria-label={`Cantidad de ${it.nombre}`}
                        valor={it.cantidad}
                        onValor={(cantidad) => update(idx, { cantidad })}
                      />
                    </TableCell>
                    <TableCell>
                      <div className="relative">
                        <span className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground text-sm pointer-events-none">
                          $
                        </span>
                        <CampoDecimal
                          aria-label={`Precio unitario de ${it.nombre}`}
                          className="pl-6"
                          valor={it.precio_unitario}
                          onValor={(precio_unitario) => update(idx, { precio_unitario })}
                        />
                      </div>
                    </TableCell>
                    <TableCell className="text-right text-sm tabular-nums">
                      {formatMXN(importe)}
                    </TableCell>
                    <TableCell>
                      <Input
                        value={it.nota}
                        placeholder="—"
                        onChange={(e) => update(idx, { nota: e.target.value })}
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3">
          <div className="min-w-0">
            <p className="text-sm font-medium">PDF con la respuesta del proveedor (obligatorio)</p>
            {pdfFile ? (
              <p className="truncate text-xs text-muted-foreground">{pdfFile.name}</p>
            ) : solicitud.pdf_url ? (
              <a
                href={solicitud.pdf_url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1 text-xs text-primary hover:underline"
              >
                <FileText className="size-3.5" /> {solicitud.pdf_nombre ?? "Ver PDF adjunto"}
              </a>
            ) : (
              <p className="text-xs text-amber-700">
                Adjunta el documento recibido del proveedor para guardar la respuesta.
              </p>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            aria-label="Seleccionar PDF de cotización"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0] ?? null;
              event.currentTarget.value = "";
              if (!file) return;
              const error = errorPdfCotizacion(file);
              if (error) {
                toast.error(error);
                return;
              }
              setPdfFile(file);
            }}
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => fileRef.current?.click()}
          >
            <Upload className="size-4 mr-1" />
            {solicitud.pdf_path || pdfFile ? "Cambiar PDF" : "Adjuntar PDF"}
          </Button>
        </div>

        {/* Cargos adicionales */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Cargos adicionales</p>
              <p className="text-xs text-muted-foreground">
                Flete, maniobras y otros. No cambian los precios unitarios.
              </p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={addExtra}>
              <Plus className="size-4 mr-1" /> Agregar cargo
            </Button>
          </div>

          {extras.length > 0 && (
            <div className="space-y-2">
              {extras.map((e) => (
                <div key={e.id} className="flex items-center gap-2">
                  <Input
                    placeholder="Concepto (ej. Flete)"
                    value={e.concepto}
                    onChange={(ev) => updateExtra(e.id, { concepto: ev.target.value })}
                    className="flex-1"
                  />
                  <div className="relative w-40">
                    <span className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground text-sm pointer-events-none">
                      $
                    </span>
                    <CampoDecimal
                      aria-label={`Monto de ${e.concepto || "cargo adicional"}`}
                      className="pl-6"
                      valor={e.monto}
                      onValor={(monto) => updateExtra(e.id, { monto })}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removeExtra(e.id)}
                    aria-label="Eliminar cargo"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}

          {validExtras.length > 0 && subtotalBase <= 0 && (
            <p className="text-xs text-destructive">Captura primero los precios de los insumos.</p>
          )}
          {cargoSinConcepto && (
            <p className="text-xs text-destructive">Escribe el concepto de cada cargo.</p>
          )}
        </div>

        <div className="flex justify-end">
          <div className="w-72 space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal insumos</span>
              <span className="tabular-nums">{formatMXN(subtotalBase)}</span>
            </div>
            {extrasTotal > 0 && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Cargos adicionales</span>
                <span className="tabular-nums">{formatMXN(extrasTotal)}</span>
              </div>
            )}
            <div className="flex justify-between border-t pt-1">
              <span className="text-muted-foreground">Subtotal</span>
              <span className="tabular-nums">{formatMXN(subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">IVA (16%)</span>
              <span className="tabular-nums">{formatMXN(iva)}</span>
            </div>
            <div className="flex justify-between border-t pt-1 font-semibold text-base">
              <span>Total</span>
              <span className="tabular-nums">{formatMXN(total)}</span>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={() => mut.mutate()} disabled={mut.isPending || !canSave}>
            Guardar respuesta
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
