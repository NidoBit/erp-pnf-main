"use client";

import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@/lib/server-fn/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/lib/toast";
import {
  Plus,
  Trash2,
  Download,
  FileText,
  ClipboardEdit,
  Send,
  Upload,
  XCircle,
  Check,
  ChevronsUpDown,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { cn } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate } from "@/lib/format";
import { leerCargos, totalCargos } from "@/lib/cotizacion-cargos";
import {
  getSolicitudesRequisicion,
  crearSolicitud,
  eliminarSolicitud,
  marcarSCEnviada,
  descartarSolicitud,
  adjuntarPdfCotizacion,
  getDatosPDF,
} from "@/lib/api-client/solicitudes-cotizacion.functions";
import {
  generarPDFSolicitudCotizacion,
  calcularTotalSC,
  formatMXN,
} from "@/lib/pdf/solicitud-cotizacion-pdf";
import { CapturarRespuestaDialog } from "./CapturarRespuestaDialog";
import { conPdfCotizacion, errorPdfCotizacion } from "./pdf-cotizacion";
import { usePermisos } from "@/hooks/usePermisos";
import { TerceroFormDialog } from "@/components/terceros/TerceroFormDialog";

const SC_BADGE: Record<string, { label: string; className: string }> = {
  borrador: { label: "Borrador", className: "bg-slate-100 text-slate-700" },
  enviada: { label: "Enviada", className: "bg-amber-100 text-amber-800" },
  recibida: { label: "Recibida", className: "bg-emerald-100 text-emerald-800" },
  descartada: { label: "Descartada", className: "bg-rose-100 text-rose-700" },
};

interface Props {
  requisicionId: string;
  reqItems: any[];
  proveedores: any[];
  solicitudes: any[];
  bloqueadoPorOC?: boolean;
  readOnly?: boolean;
  creando: boolean;
  onCreandoChange: (creando: boolean) => void;
}

export function SolicitudesTab({
  requisicionId,
  reqItems,
  proveedores,
  solicitudes,
  bloqueadoPorOC = false,
  readOnly = false,
  creando,
  onCreandoChange,
}: Props) {
  const qc = useQueryClient();
  const { can } = usePermisos();
  const puedeGestionar = !readOnly && can("cotizaciones.gestionar");
  const eliminarFn = useServerFn(eliminarSolicitud);
  const enviarFn = useServerFn(marcarSCEnviada);
  const descartarFn = useServerFn(descartarSolicitud);
  const pdfFn = useServerFn(getDatosPDF);

  const [capturando, setCapturando] = useState<any | null>(null);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["solicitudes", requisicionId] });

  const handlePDF = async (solicitudId: string, marcarTambien: boolean) => {
    try {
      const data = await pdfFn({ data: { solicitudId } });
      void generarPDFSolicitudCotizacion(data as any);
      if (marcarTambien) {
        await enviarFn({ data: { solicitudId } });
        toast.success("Solicitud marcada como enviada");
      }
      invalidate();
    } catch (e: any) {
      toast.error(e?.message ?? "Error al generar PDF");
    }
  };

  const handleEliminar = async (solicitudId: string) => {
    try {
      await eliminarFn({ data: { solicitudId } });
      toast.success("Solicitud eliminada");
      invalidate();
    } catch (e: any) {
      toast.error(e?.message ?? "Error");
    }
  };

  const handleDescartar = async (solicitudId: string) => {
    try {
      await descartarFn({ data: { solicitudId } });
      toast.success("Solicitud descartada");
      invalidate();
    } catch (e: any) {
      toast.error(e?.message ?? "Error");
    }
  };

  return (
    <div className="space-y-4">
      {bloqueadoPorOC && (
        <Card className="p-3 bg-amber-50 border-amber-200">
          <p className="text-sm text-amber-900">
            Ya se generaron órdenes de compra; las respuestas recibidas quedan como referencia y no
            pueden editarse ni descartarse. Aún puedes cotizar lo que falte por pedir.
          </p>
        </Card>
      )}

      {solicitudes.length === 0 && !creando && (
        <Card className="p-8 text-center border-dashed">
          <FileText className="size-8 mx-auto text-muted-foreground" />
          <p className="mt-2 text-sm text-muted-foreground">Aún no hay solicitudes de cotización</p>
        </Card>
      )}

      {solicitudes.map((sc) => {
        const meta = SC_BADGE[sc.estatus];
        const total = calcularTotalSC(sc.items ?? []) + totalCargos(leerCargos(sc.cargos));
        return (
          <Card key={sc.id} className="p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-semibold">{sc.folio}</p>
                  <Badge className={meta?.className}>{meta?.label}</Badge>
                  {sc.estatus === "recibida" && (
                    <span className="text-sm font-semibold tabular-nums">
                      {formatMXN(total)}{" "}
                      <span className="text-xs font-normal text-muted-foreground">
                        antes de IVA
                      </span>
                    </span>
                  )}
                </div>
                <p className="text-sm text-muted-foreground">{sc.proveedor?.razon_social ?? "—"}</p>
                {sc.enviada_at && sc.estatus !== "borrador" && (
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Enviada · {formatDate(sc.enviada_at)}
                    {sc.recibida_at && ` · Recibida ${formatDate(sc.recibida_at)}`}
                  </p>
                )}
              </div>
              <span className="text-xs text-muted-foreground whitespace-nowrap">
                {(sc.items ?? []).length} insumo{(sc.items ?? []).length === 1 ? "" : "s"}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => handlePDF(sc.id, sc.estatus === "borrador" && puedeGestionar)}
              >
                <Download className="size-4 mr-1" />
                {sc.estatus === "borrador" && puedeGestionar
                  ? "Descargar y marcar enviada"
                  : "Descargar solicitud"}
              </Button>
              {sc.pdf_url && (
                <Button size="sm" variant="outline" asChild>
                  <a href={sc.pdf_url} target="_blank" rel="noreferrer" title={sc.pdf_nombre}>
                    <FileText className="size-4 mr-1" />
                    Ver PDF del proveedor
                  </a>
                </Button>
              )}
              {sc.estatus === "recibida" && !sc.pdf_path && (
                <PdfFaltante solicitud={sc} puedeAdjuntar={puedeGestionar} onSaved={invalidate} />
              )}
              {puedeGestionar &&
                (sc.estatus === "enviada" || (sc.estatus === "recibida" && !bloqueadoPorOC)) && (
                  <Button
                    size="sm"
                    variant={sc.estatus === "recibida" ? "outline" : "default"}
                    onClick={() => setCapturando(sc)}
                  >
                    <ClipboardEdit className="size-4 mr-1" />
                    {sc.estatus === "recibida" ? "Editar respuesta" : "Capturar respuesta"}
                  </Button>
                )}
              {puedeGestionar && sc.estatus === "borrador" && (
                <Button size="sm" variant="ghost" onClick={() => handleEliminar(sc.id)}>
                  <Trash2 className="size-4 mr-1" />
                  Eliminar
                </Button>
              )}
              {puedeGestionar &&
                (sc.estatus === "enviada" || (sc.estatus === "recibida" && !bloqueadoPorOC)) && (
                  <Button size="sm" variant="ghost" onClick={() => handleDescartar(sc.id)}>
                    <XCircle className="size-4 mr-1" />
                    Descartar
                  </Button>
                )}
              {puedeGestionar && sc.estatus === "descartada" && (
                <Button size="sm" variant="ghost" onClick={() => handleEliminar(sc.id)}>
                  <Trash2 className="size-4 mr-1" />
                  Eliminar
                </Button>
              )}
            </div>
          </Card>
        );
      })}

      {puedeGestionar &&
        (creando ? (
          <NuevaSolicitudForm
            requisicionId={requisicionId}
            reqItems={reqItems}
            proveedores={proveedores}
            onClose={() => onCreandoChange(false)}
          />
        ) : (
          <Button variant="outline" className="w-full" onClick={() => onCreandoChange(true)}>
            <Plus className="size-4 mr-1" /> Nueva solicitud de cotización
          </Button>
        ))}

      {capturando && (
        <CapturarRespuestaDialog
          solicitud={capturando}
          open={!!capturando}
          onOpenChange={(o) => !o && setCapturando(null)}
          requisicionId={requisicionId}
        />
      )}
    </div>
  );
}

/** Respuestas capturadas antes de que el PDF fuera obligatorio. */
function PdfFaltante({
  solicitud,
  puedeAdjuntar,
  onSaved,
}: {
  solicitud: any;
  puedeAdjuntar: boolean;
  onSaved: () => void;
}) {
  const adjuntarFn = useServerFn(adjuntarPdfCotizacion);
  const fileRef = useRef<HTMLInputElement>(null);
  const m = useMutation({
    mutationFn: (archivo: File) =>
      conPdfCotizacion(solicitud, archivo, (pdf) =>
        adjuntarFn({ data: { solicitudId: solicitud.id, ...pdf } }),
      ),
    onSuccess: () => {
      toast.success("PDF del proveedor guardado");
      onSaved();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!puedeAdjuntar) {
    return <span className="self-center text-xs text-amber-700">Falta el PDF del proveedor</span>;
  }
  return (
    <>
      <input
        ref={fileRef}
        type="file"
        accept=".pdf,application/pdf"
        className="hidden"
        aria-label={`PDF del proveedor de ${solicitud.folio}`}
        onChange={(e) => {
          const archivo = e.currentTarget.files?.[0];
          e.currentTarget.value = "";
          if (!archivo) return;
          const error = errorPdfCotizacion(archivo);
          if (error) toast.error(error);
          else m.mutate(archivo);
        }}
      />
      <Button
        size="sm"
        variant="outline"
        className="border-amber-300 text-amber-800"
        disabled={m.isPending}
        onClick={() => fileRef.current?.click()}
      >
        <Upload className="size-4 mr-1" />
        {m.isPending ? "Guardando…" : "Falta el PDF: adjuntar"}
      </Button>
    </>
  );
}

function NuevaSolicitudForm({
  requisicionId,
  reqItems,
  proveedores,
  onClose,
}: {
  requisicionId: string;
  reqItems: any[];
  proveedores: any[];
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const crearFn = useServerFn(crearSolicitud);
  const pdfFn = useServerFn(getDatosPDF);

  // El formulario vive al final de la lista: se trae a la vista al abrirlo.
  const formRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    formRef.current?.scrollIntoView({ block: "nearest" });
  }, []);

  const [proveedorId, setProveedorId] = useState<string>("");
  const [crearProveedor, setCrearProveedor] = useState(false);
  const [notas, setNotas] = useState("");
  const [seleccion, setSeleccion] = useState<
    Record<string, { incluido: boolean; cantidad: number }>
  >(() =>
    Object.fromEntries(
      reqItems.map((it: any) => [it.insumo.id, { incluido: true, cantidad: Number(it.cantidad) }]),
    ),
  );

  const incluidos = Object.entries(seleccion).filter(([, v]) => v.incluido && v.cantidad > 0);

  const mut = useMutation({
    mutationFn: async (opts: { descargarPDF: boolean }) => {
      if (!proveedorId) throw new Error("Selecciona un proveedor");
      if (incluidos.length === 0) throw new Error("Selecciona al menos un insumo");
      const created = await crearFn({
        data: {
          requisicionId,
          proveedorId,
          notas: notas || null,
          insumos: incluidos.map(([insumo_id, v]) => ({ insumo_id, cantidad: v.cantidad })),
        },
      });
      if (opts.descargarPDF) {
        const data = await pdfFn({ data: { solicitudId: (created as any).id } });
        void generarPDFSolicitudCotizacion(data as any);
      }
      return created;
    },
    onSuccess: () => {
      toast.success("Solicitud creada");
      qc.invalidateQueries({ queryKey: ["solicitudes", requisicionId] });
      qc.invalidateQueries({ queryKey: ["requisiciones"] });
      qc.invalidateQueries({ queryKey: ["pendientes"] });
      onClose();
    },
    onError: (e: any) => toast.error(e?.message ?? "Error"),
  });

  return (
    <Card ref={formRef} className="scroll-my-4 p-4 space-y-3 border-primary/40">
      <h3 className="font-semibold">Nueva solicitud</h3>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="text-xs text-muted-foreground">Proveedor</label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="min-w-0 flex-1">
              <ProveedorCombobox
                proveedores={proveedores}
                value={proveedorId}
                onChange={setProveedorId}
              />
            </div>
            <Button type="button" variant="outline" onClick={() => setCrearProveedor(true)}>
              <Plus className="size-4" /> Añadir proveedor
            </Button>
          </div>
        </div>
      </div>

      <div>
        <label className="text-xs text-muted-foreground">
          Insumos a cotizar ({incluidos.length} de {reqItems.length})
        </label>
        <div className="border rounded-md overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10" />
                <TableHead>Insumo</TableHead>
                <TableHead className="text-right">Cantidad req.</TableHead>
                <TableHead className="w-32">Cantidad a pedir</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {reqItems.map((it: any) => {
                const id = it.insumo.id;
                const row = seleccion[id];
                return (
                  <TableRow key={id}>
                    <TableCell>
                      <Checkbox
                        checked={row.incluido}
                        onCheckedChange={(v) =>
                          setSeleccion((s) => ({ ...s, [id]: { ...s[id], incluido: !!v } }))
                        }
                      />
                    </TableCell>
                    <TableCell className="text-sm">{it.insumo.nombre}</TableCell>
                    <TableCell className="text-right text-sm whitespace-nowrap">
                      {Number(it.cantidad)} {it.insumo.unidad}
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        disabled={!row.incluido}
                        value={row.cantidad || ""}
                        onChange={(e) =>
                          setSeleccion((s) => ({
                            ...s,
                            [id]: { ...s[id], cantidad: Number(e.target.value) || 0 },
                          }))
                        }
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </div>

      <div>
        <label className="text-xs text-muted-foreground">Notas para el proveedor (opcional)</label>
        <Textarea
          value={notas}
          onChange={(e) => setNotas(e.target.value)}
          placeholder="Tiempo de entrega esperado, condiciones especiales, etc."
          rows={2}
        />
      </div>

      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
        <Button onClick={() => mut.mutate({ descargarPDF: false })} disabled={mut.isPending}>
          Guardar solicitud
        </Button>
      </div>

      {crearProveedor && (
        <TerceroFormDialog
          open
          categoriaFija="proveedor"
          onClose={() => setCrearProveedor(false)}
          onSaved={async (id) => {
            await qc.invalidateQueries({ queryKey: ["proveedores-list"] });
            if (!id) return;
            const proveedor = (qc.getQueryData<any[]>(["proveedores-list"]) ?? []).find(
              (p) => p.id === id,
            );
            if (proveedor?.estatus_autorizacion === "autorizado") {
              setProveedorId(id);
            } else {
              toast.info("El proveedor requiere autorización antes de usarlo en una cotización.");
            }
          }}
        />
      )}
    </Card>
  );
}

function ProveedorCombobox({
  proveedores,
  value,
  onChange,
}: {
  proveedores: any[];
  value: string;
  onChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const selected = proveedores.find((p: any) => p.id === value);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between font-normal"
        >
          <span className="truncate">
            {selected ? (
              <>
                {selected.razon_social}
                {selected.nombre_comercial ? (
                  <span className="text-muted-foreground"> ({selected.nombre_comercial})</span>
                ) : null}
              </>
            ) : (
              <span className="text-muted-foreground">Selecciona proveedor</span>
            )}
          </span>
          <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="p-0 w-[--radix-popover-trigger-width]"
        align="start"
        onWheel={(e) => e.stopPropagation()}
        onTouchMove={(e) => e.stopPropagation()}
      >
        <Command>
          <CommandInput placeholder="Buscar por razón social o nombre comercial…" />
          <CommandList>
            <CommandEmpty>Sin resultados</CommandEmpty>
            <CommandGroup>
              {proveedores.map((p: any) => (
                <CommandItem
                  key={p.id}
                  value={`${p.razon_social ?? ""} ${p.nombre_comercial ?? ""}`}
                  onSelect={() => {
                    onChange(p.id);
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn("mr-2 size-4", value === p.id ? "opacity-100" : "opacity-0")}
                  />
                  <span className="truncate">
                    {p.razon_social}
                    {p.nombre_comercial ? (
                      <span className="text-muted-foreground"> ({p.nombre_comercial})</span>
                    ) : null}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
