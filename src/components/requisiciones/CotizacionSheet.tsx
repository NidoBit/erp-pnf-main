"use client";

import { formatMXN as mxn } from "@/lib/format";

import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@/lib/server-fn/client";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { toast } from "@/lib/toast";
import {
  CheckCircle2,
  Circle,
  CircleDot,
  FileText,
  Send,
  Wallet,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate } from "@/lib/format";
import { leerCargos } from "@/lib/cotizacion-cargos";
import { diasDesde, formatFechaCivil } from "@/lib/fecha-civil";
import {
  estadosPorInsumo,
  insumosVencidos,
  progresoEtapas,
  siguientePaso,
  type EstadoEtapa,
  type EstadoInsumo,
} from "@/lib/requisicion-progreso";
import {
  getCotizacionRequisicion,
  listProveedores,
  enviarOCASupervisor,
  reabrirOC,
  enviarOCAProveedor,
} from "@/lib/api-client/cotizaciones.functions";
import { listPagosOC, cancelarPagoOC } from "@/lib/api-client/pagos.functions";
import { FacturasOCPanel } from "@/components/pagos/FacturasOCPanel";
import { FacturasPagoCelda } from "@/components/pagos/FacturasPagoCelda";
import { invalidarFacturas } from "@/components/pagos/useFacturasPago";
import { RegistrarPagoOCDialog } from "@/components/pagos/RegistrarPagoOCDialog";
import { SubirFacturasPagoDialog } from "@/components/pagos/SubirFacturasPagoDialog";
import { RecepcionDialog } from "@/components/almacen/RecepcionDialog";
import { useConfirm } from "@/hooks/useConfirm";

import { getSolicitudesRequisicion } from "@/lib/api-client/solicitudes-cotizacion.functions";
import { RenglonesIva } from "./RenglonesIva";
import { SolicitudesTab } from "./SolicitudesTab";
import { ComparativaTable } from "./ComparativaTable";
import { RecepcionesTab } from "./RecepcionesTab";
import { useEffectiveRoles } from "@/stores/auth";
import { usePermisos } from "@/hooks/usePermisos";

export type CotizacionTab = "requisicion" | "solicitudes" | "comparativa" | "ocs" | "recepciones";

interface Props {
  requisicionId: string;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  initialTab?: CotizacionTab;
  readOnly?: boolean;
}

const OC_BADGE: Record<string, { label: string; className: string }> = {
  borrador: { label: "Borrador", className: "bg-slate-100 text-slate-700" },
  pendiente_autorizacion: {
    label: "Pendiente autorización",
    className: "bg-amber-100 text-amber-800",
  },
  autorizada: { label: "Autorizada", className: "bg-emerald-100 text-emerald-800" },
  enviada: { label: "Enviada al proveedor", className: "bg-blue-100 text-blue-800" },
  recibida_parcial: { label: "Recibida parcial", className: "bg-cyan-100 text-cyan-800" },
  recibida: { label: "Recibida", className: "bg-teal-100 text-teal-800" },
  rechazada: { label: "Rechazada", className: "bg-rose-100 text-rose-800" },
  pagada: { label: "Pagada", className: "bg-violet-100 text-violet-800" },
};

const REQ_BADGE: Record<string, { label: string; className: string }> = {
  borrador: { label: "Borrador", className: "bg-slate-100 text-slate-700" },
  enviada: { label: "Enviada", className: "bg-blue-100 text-blue-800" },
  en_cotizacion: { label: "En cotización", className: "bg-amber-100 text-amber-800" },
  pendiente_autorizacion: {
    label: "Pendiente autorización",
    className: "bg-amber-100 text-amber-800",
  },
  cotizada: { label: "Cotizada", className: "bg-indigo-100 text-indigo-800" },
  autorizada: { label: "Autorizada", className: "bg-emerald-100 text-emerald-800" },
  oc_generada: { label: "OC generada", className: "bg-emerald-100 text-emerald-800" },
  completada: { label: "Completada", className: "bg-emerald-100 text-emerald-800" },
  rechazada: { label: "Rechazada", className: "bg-rose-100 text-rose-800" },
};

const INSUMO_BADGE: Record<EstadoInsumo, { label: string; className: string }> = {
  sin_cotizar: { label: "Sin cotizar", className: "bg-slate-100 text-slate-700" },
  en_cotizacion: { label: "Esperando precio", className: "bg-amber-100 text-amber-800" },
  cotizado: { label: "Cotizado", className: "bg-blue-100 text-blue-800" },
  por_autorizar: { label: "Por autorizar", className: "bg-amber-100 text-amber-800" },
  pedido_parcial: { label: "Pedido parcial", className: "bg-amber-100 text-amber-800" },
  pedido: { label: "Pedido", className: "bg-blue-100 text-blue-800" },
  recibido_parcial: { label: "Recibido parcial", className: "bg-amber-100 text-amber-800" },
  recibido: { label: "Recibido", className: "bg-emerald-100 text-emerald-800" },
};

const ETAPA_ICONO: Record<EstadoEtapa, { Icono: typeof Circle; clase: string; texto: string }> = {
  completa: { Icono: CheckCircle2, clase: "text-emerald-700", texto: "completa" },
  en_curso: { Icono: CircleDot, clase: "text-primary-ink", texto: "en curso" },
  pendiente: { Icono: Circle, clase: "text-muted-foreground/60", texto: "pendiente" },
};

export function CotizacionSheet({
  requisicionId,
  open,
  onOpenChange,
  initialTab = "requisicion",
  readOnly = false,
}: Props) {
  const qc = useQueryClient();
  const fetchCot = useServerFn(getCotizacionRequisicion);
  const fetchProv = useServerFn(listProveedores);
  const fetchSols = useServerFn(getSolicitudesRequisicion);
  const enviarFn = useServerFn(enviarOCASupervisor);
  const reabrirFn = useServerFn(reabrirOC);
  const enviarProvFn = useServerFn(enviarOCAProveedor);

  const roles = useEffectiveRoles();

  const [tab, setTab] = useState<CotizacionTab>(initialTab);
  const [creandoSolicitud, setCreandoSolicitud] = useState(false);

  const cotQ = useQuery({
    queryKey: ["cotizacion", requisicionId],
    queryFn: () => fetchCot({ data: { requisicionId } }),
    enabled: open,
  });
  const provQ = useQuery({
    queryKey: ["proveedores-list"],
    queryFn: () => fetchProv(),
    enabled: open,
  });
  const solsQ = useQuery({
    queryKey: ["solicitudes", requisicionId],
    queryFn: () => fetchSols({ data: { requisicionId } }),
    enabled: open,
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["cotizacion", requisicionId] });
    qc.invalidateQueries({ queryKey: ["requisiciones"] });
    qc.invalidateQueries({ queryKey: ["pendientes"] });
  };

  const enviarMut = useMutation({
    mutationFn: (ocId: string) => enviarFn({ data: { ocId } }),
    onSuccess: () => {
      toast.success("OC enviada al supervisor");
      invalidate();
    },
    onError: (e: any) => toast.error(e?.message ?? "Error"),
  });

  const reabrirMut = useMutation({
    mutationFn: (ocId: string) => reabrirFn({ data: { ocId } }),
    onSuccess: () => {
      toast.success("OC reabierta");
      invalidate();
    },
    onError: (e: any) => toast.error(e?.message ?? "Error"),
  });

  const enviarProvMut = useMutation({
    mutationFn: (ocId: string) => enviarProvFn({ data: { ocId } }),
    onSuccess: () => {
      toast.success("OC marcada como enviada al proveedor");
      invalidate();
    },
    onError: (e: any) => toast.error(e?.message ?? "Error"),
  });

  const { can } = usePermisos();
  const puedeGestionar = !readOnly && can("cotizaciones.gestionar");
  const puedeCrearOC = !readOnly && can("oc.crear");
  const puedeCancelarOC = !readOnly && can("oc.cancelar");
  const puedeVerFacturas =
    can("cxp.ver") && (roles.includes("director") || roles.includes("administrativo"));
  const puedeRecibirRol = roles.includes("director") || roles.includes("residente");

  // En celular las pestañas no caben: se desplaza el riel hasta la activa.
  const rielRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    rielRef.current
      ?.querySelector('[data-state="active"]')
      ?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [tab, cotQ.isLoading, solsQ.isLoading]);

  if (!open) return null;

  const req = (cotQ.data as any)?.requisicion;
  const reqItems: any[] = req?.items ?? [];
  const paquetes: any[] = (cotQ.data as any)?.paquetes ?? [];
  const ocs: any[] = (cotQ.data as any)?.ocs ?? [];
  const proveedores: any[] = provQ.data ?? [];
  const solicitudes: any[] = solsQ.data ?? [];

  const datos = { estatus: req?.estatus, items: reqItems, solicitudes, ocs };
  const estados = estadosPorInsumo(datos);
  const etapas = progresoEtapas(datos, estados);
  const paso = siguientePaso(datos, estados, {
    gestionar: puedeGestionar,
    crearOC: puedeCrearOC,
    autorizar: !readOnly && can("oc.autorizar"),
    recibir: puedeRecibirRol,
    pagar: can("cxp.registrar_pago"),
  });
  const vencidos = insumosVencidos(reqItems, estados);
  const hayNotas = reqItems.some((it) => it.nota);

  const cargando = cotQ.isLoading || solsQ.isLoading;
  const fallo = cotQ.isError || solsQ.isError;

  const irA = (destino: CotizacionTab, nuevaSolicitud = false) => {
    setTab(destino);
    setCreandoSolicitud(nuevaSolicitud);
  };
  // El botón desaparece cuando ya se está en el lugar al que lleva.
  const accion =
    paso.accion && (paso.accion.etapa !== tab || (paso.accion.nuevaSolicitud && !creandoSolicitud))
      ? paso.accion
      : null;

  const pestanas: Array<{ valor: CotizacionTab; etiqueta: string; cuenta?: number }> = [
    { valor: "requisicion", etiqueta: "Requisición" },
    { valor: "solicitudes", etiqueta: "Cotizaciones", cuenta: solicitudes.length },
    { valor: "comparativa", etiqueta: "Comparativa" },
    { valor: "ocs", etiqueta: "Órdenes de compra", cuenta: ocs.length },
    { valor: "recepciones", etiqueta: "Recepciones" },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex flex-col gap-0 overflow-hidden p-0 sm:p-0">
        <DialogHeader className="shrink-0 space-y-3 border-b bg-card py-4 pl-4 pr-12 text-left sm:pl-6">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <DialogTitle>
              Requisición <span className="whitespace-nowrap font-mono">{req?.folio ?? "—"}</span>
            </DialogTitle>
            {req?.estatus && (
              <Badge
                className={`border-transparent shadow-none ${REQ_BADGE[req.estatus]?.className ?? "bg-slate-100 text-slate-700"}`}
              >
                {REQ_BADGE[req.estatus]?.label ?? req.estatus}
              </Badge>
            )}
            {!cargando && !fallo && vencidos > 0 && (
              <Badge className="gap-1 border-transparent bg-rose-100 text-rose-800 shadow-none">
                <TriangleAlert className="size-3" aria-hidden />
                {vencidos} {vencidos === 1 ? "insumo vencido" : "insumos vencidos"}
              </Badge>
            )}
          </div>
          <DialogDescription className="sr-only">
            Compara precios, asigna proveedores y da seguimiento a las órdenes de compra.
          </DialogDescription>
          {req && (
            <dl className="flex flex-wrap gap-x-6 gap-y-1 text-xs">
              <DatoRequisicion etiqueta="Obra" valor={req.obra_nombre ?? "—"} />
              <DatoRequisicion etiqueta="Solicitante" valor={req.solicitante ?? "—"} />
              <DatoRequisicion etiqueta="Creada" valor={formatDate(req.created_at)} />
              <DatoRequisicion etiqueta="Enviada" valor={formatDate(req.enviada_at)} />
            </dl>
          )}
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
          {cargando ? (
            <p className="text-sm text-muted-foreground">Cargando…</p>
          ) : fallo ? (
            <div className="space-y-3">
              <p className="text-sm text-destructive">No se pudo cargar la requisición.</p>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  void cotQ.refetch();
                  void solsQ.refetch();
                }}
              >
                Reintentar
              </Button>
            </div>
          ) : (
            <Tabs value={tab} onValueChange={(v) => irA(v as CotizacionTab)}>
              <TabsList
                ref={rielRef}
                className="flex w-full justify-start sm:justify-start lg:grid lg:grid-cols-5"
              >
                {pestanas.map(({ valor, etiqueta, cuenta }) => {
                  const { Icono, clase, texto } = ETAPA_ICONO[etapas[valor]];
                  return (
                    <TabsTrigger key={valor} value={valor} className="gap-1.5">
                      <Icono className={`size-4 shrink-0 ${clase}`} aria-hidden />
                      {etiqueta}
                      {!!cuenta && (
                        <span className="text-xs tabular-nums text-muted-foreground">{cuenta}</span>
                      )}
                      <span className="sr-only">({texto})</span>
                    </TabsTrigger>
                  );
                })}
              </TabsList>

              <TabsContent value="requisicion" className="mt-4 space-y-4">
                {req?.notas && (
                  <p className="rounded-md bg-muted p-3 text-sm">
                    <strong>Notas:</strong> {req.notas}
                  </p>
                )}

                <div className="overflow-hidden rounded-xl border bg-card">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="pl-4 text-xs">Insumo</TableHead>
                        <TableHead className="pr-4 text-right text-xs">Cantidad</TableHead>
                        <TableHead className="hidden pl-6 text-xs sm:table-cell">
                          Fecha requerida
                        </TableHead>
                        <TableHead className="hidden text-xs sm:table-cell">Estado</TableHead>
                        {hayNotas && <TableHead className="text-xs">Nota</TableHead>}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {reqItems.length === 0 && (
                        <TableRow>
                          <TableCell
                            colSpan={hayNotas ? 5 : 4}
                            className="text-center text-sm text-muted-foreground"
                          >
                            Sin insumos
                          </TableCell>
                        </TableRow>
                      )}
                      {reqItems.map((it: any) => {
                        const estado = estados.get(it.insumo?.id) ?? "sin_cotizar";
                        const meta = INSUMO_BADGE[estado];
                        const sello = (
                          <Badge className={`border-transparent shadow-none ${meta.className}`}>
                            {meta.label}
                          </Badge>
                        );
                        const fecha = (
                          <FechaRequerida
                            fecha={it.fecha_requerida}
                            recibido={estado === "recibido"}
                          />
                        );
                        return (
                          <TableRow key={it.id}>
                            <TableCell className="min-w-[160px] pl-4 font-medium">
                              {it.insumo?.nombre}
                              <div className="mt-1.5 flex flex-col items-start gap-1.5 font-normal sm:hidden">
                                {fecha}
                                {sello}
                              </div>
                            </TableCell>
                            <TableCell className="whitespace-nowrap pr-4 text-right tabular-nums">
                              {Number(it.cantidad)} {it.insumo?.unidad}
                            </TableCell>
                            <TableCell className="hidden whitespace-nowrap pl-6 sm:table-cell">
                              {fecha}
                            </TableCell>
                            <TableCell className="hidden whitespace-nowrap sm:table-cell">
                              {sello}
                            </TableCell>
                            {hayNotas && (
                              <TableCell className="min-w-[140px] text-muted-foreground">
                                {it.nota ?? ""}
                              </TableCell>
                            )}
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </TabsContent>

              <TabsContent value="solicitudes" className="mt-4">
                <SolicitudesTab
                  requisicionId={requisicionId}
                  reqItems={reqItems}
                  proveedores={proveedores}
                  solicitudes={solicitudes}
                  bloqueadoPorOC={ocs.some((o: any) => o.estatus !== "rechazada")}
                  readOnly={readOnly}
                  creando={creandoSolicitud}
                  onCreandoChange={setCreandoSolicitud}
                />
              </TabsContent>

              <TabsContent
                value="comparativa"
                forceMount
                className="mt-4 data-[state=inactive]:hidden"
              >
                <ComparativaTable
                  reqItems={reqItems}
                  solicitudes={solicitudes}
                  paquetes={paquetes}
                  ocs={ocs}
                  requisicionId={requisicionId}
                  roles={roles}
                  readOnly={readOnly}
                />
              </TabsContent>

              <TabsContent value="ocs" className="space-y-3 mt-4">
                {ocs.length === 0 && (
                  <Card className="p-8 text-center border-dashed">
                    <FileText className="size-8 mx-auto text-muted-foreground" />
                    <p className="mt-2 text-sm text-muted-foreground">
                      Aún no hay órdenes de compra
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Asigna proveedores en Comparativa y envíalos a autorización.
                    </p>
                  </Card>
                )}
                {ocs.map((oc) => {
                  const items = oc.paquete?.items ?? [];
                  const total = Number(oc.total);
                  const pagado = Number(oc.monto_pagado ?? 0);
                  const saldoPendiente = +(total - pagado).toFixed(2);
                  const estadoPagoRaw: "pendiente" | "parcial" | "pagado" =
                    oc.estado_pago ?? "pendiente";
                  const fullyPaid =
                    estadoPagoRaw === "pagado" || (pagado > 0 && pagado + 0.01 >= total);
                  const estadoPago: "pendiente" | "parcial" | "pagado" = fullyPaid
                    ? "pagado"
                    : estadoPagoRaw;
                  const recibidoMap: Record<string, number> = oc.recibido_por_insumo ?? {};
                  const recepcionCompleta: boolean = !!oc.recepcion_completa;
                  const cerrada = recepcionCompleta && estadoPago === "pagado";
                  const meta = OC_BADGE[oc.estatus];
                  const puedePagar =
                    can("cxp.registrar_pago") &&
                    (oc.estatus === "autorizada" ||
                      oc.estatus === "enviada" ||
                      oc.estatus === "recibida_parcial" ||
                      oc.estatus === "recibida") &&
                    !fullyPaid;
                  const puedeRecibir =
                    puedeRecibirRol &&
                    (oc.estatus === "enviada" || oc.estatus === "recibida_parcial") &&
                    !cerrada;
                  return (
                    <Card key={oc.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-semibold">{oc.folio}</p>
                            {cerrada ? (
                              <Badge className="bg-emerald-100 text-emerald-800">Cerrada</Badge>
                            ) : (
                              <>
                                <Badge className={meta?.className}>{meta?.label}</Badge>
                                {(oc.estatus === "autorizada" ||
                                  oc.estatus === "enviada" ||
                                  oc.estatus === "recibida_parcial" ||
                                  oc.estatus === "recibida" ||
                                  estadoPago !== "pendiente") && (
                                  <Badge
                                    className={
                                      estadoPago === "pagado"
                                        ? "bg-emerald-100 text-emerald-800"
                                        : estadoPago === "parcial"
                                          ? "bg-amber-100 text-amber-800"
                                          : "bg-slate-100 text-slate-700"
                                    }
                                  >
                                    {estadoPago === "pagado"
                                      ? "Pagada"
                                      : estadoPago === "parcial"
                                        ? "Pago parcial"
                                        : "Sin pago"}
                                  </Badge>
                                )}
                              </>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground">
                            {oc.proveedor?.razon_social}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-lg font-semibold">{mxn(total)}</p>
                          {pagado > 0 && (
                            <p className="text-xs text-muted-foreground">
                              Pagado {mxn(pagado)} · pend. {mxn(saldoPendiente)}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="border rounded-md overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Insumo</TableHead>
                              <TableHead className="text-right">Pedido</TableHead>
                              <TableHead className="text-right">Recibido</TableHead>
                              <TableHead className="text-right">P. Unit</TableHead>
                              <TableHead className="text-right">Subtotal</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {items.map((it: any) => {
                              const pedido = Number(it.cantidad);
                              const recibido = Number(recibidoMap[it.insumo?.id] ?? 0);
                              const cls =
                                recibido <= 0
                                  ? "text-muted-foreground"
                                  : recibido + 1e-6 < pedido
                                    ? "text-amber-700"
                                    : "text-emerald-700";
                              return (
                                <TableRow key={it.id}>
                                  <TableCell>{it.insumo?.nombre}</TableCell>
                                  <TableCell className="text-right">
                                    {pedido} {it.insumo?.unidad}
                                  </TableCell>
                                  <TableCell className={`text-right font-medium ${cls}`}>
                                    {recibido} {it.insumo?.unidad}
                                  </TableCell>
                                  <TableCell className="text-right">
                                    {mxn(Number(it.precio_unitario))}
                                  </TableCell>
                                  <TableCell className="text-right">
                                    {mxn(Number(it.subtotal))}
                                  </TableCell>
                                </TableRow>
                              );
                            })}
                            {leerCargos(oc.cargos).map((c, i) => (
                              <TableRow key={`cargo-${i}`}>
                                <TableCell colSpan={4}>
                                  {c.concepto}{" "}
                                  <span className="text-xs text-muted-foreground">
                                    (cargo adicional)
                                  </span>
                                </TableCell>
                                <TableCell className="text-right">{mxn(c.monto)}</TableCell>
                              </TableRow>
                            ))}
                            <RenglonesIva
                              subtotal={total - Number(oc.iva)}
                              iva={Number(oc.iva)}
                              columnas={4}
                            />
                          </TableBody>
                        </Table>
                      </div>

                      {oc.estatus === "borrador" && (
                        <div className="flex justify-end gap-2">
                          <Button size="sm" variant="outline" onClick={() => irA("comparativa")}>
                            Editar en Comparativa
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => enviarMut.mutate(oc.id)}
                            disabled={enviarMut.isPending}
                          >
                            <Send className="size-4 mr-1" /> Enviar a supervisor
                          </Button>
                        </div>
                      )}
                      {oc.estatus === "pendiente_autorizacion" && (
                        <p className="text-sm text-muted-foreground">
                          Enviada al supervisor ·{" "}
                          {oc.enviada_supervisor_at ? formatDate(oc.enviada_supervisor_at) : "—"}
                        </p>
                      )}
                      {oc.estatus === "autorizada" && (
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <p className="text-sm flex items-center gap-1 text-emerald-700">
                            <CheckCircle2 className="size-4" /> Autorizada{" "}
                            {oc.autorizada_at ? `· ${formatDate(oc.autorizada_at)}` : ""}
                          </p>
                          {puedeCrearOC && (
                            <Button
                              size="sm"
                              onClick={() => enviarProvMut.mutate(oc.id)}
                              disabled={enviarProvMut.isPending}
                            >
                              <Send className="size-4 mr-1" /> Marcar como enviada al proveedor
                            </Button>
                          )}
                        </div>
                      )}
                      {(oc.estatus === "enviada" ||
                        oc.estatus === "recibida_parcial" ||
                        oc.estatus === "recibida") &&
                        !cerrada && (
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <p className="text-sm flex items-center gap-1 text-blue-700">
                              <Send className="size-4" /> Enviada al proveedor{" "}
                              {oc.enviada_proveedor_at
                                ? `· ${formatDate(oc.enviada_proveedor_at)}`
                                : ""}
                            </p>
                            {puedeRecibir && (
                              <OCRecepcionButton ocId={oc.id} onSaved={invalidate} />
                            )}
                          </div>
                        )}
                      {cerrada && (
                        <p className="text-sm flex items-center gap-1 text-emerald-700">
                          <CheckCircle2 className="size-4" /> Cerrada
                          {oc.ultima_recepcion_at ? ` · ${formatDate(oc.ultima_recepcion_at)}` : ""}
                        </p>
                      )}
                      {oc.estatus === "rechazada" && (
                        <div className="space-y-2">
                          {oc.notas_supervisor && (
                            <p className="text-sm text-rose-700 bg-rose-50 p-2 rounded-md">
                              <strong>Motivo:</strong> {oc.notas_supervisor}
                            </p>
                          )}
                          <div className="flex justify-end gap-2">
                            <Button size="sm" variant="outline" onClick={() => irA("comparativa")}>
                              Revisar en Comparativa
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => reabrirMut.mutate(oc.id)}
                              disabled={reabrirMut.isPending}
                            >
                              Reabrir
                            </Button>
                          </div>
                        </div>
                      )}

                      {(oc.estatus === "autorizada" ||
                        oc.estatus === "enviada" ||
                        oc.estatus === "recibida_parcial" ||
                        oc.estatus === "recibida" ||
                        pagado > 0) && (
                        <>
                          {puedeVerFacturas && (
                            <FacturasOCPanel
                              ocId={oc.id}
                              descripcion={`${oc.folio} · ${oc.proveedor?.razon_social ?? "Proveedor"}`}
                            />
                          )}
                          <OCPagosPanel
                            ocId={oc.id}
                            ocFolio={oc.folio}
                            saldoPendiente={saldoPendiente}
                            puedePagar={puedePagar}
                            puedeCancelar={puedeCancelarOC}
                            onChange={invalidate}
                          />
                        </>
                      )}
                    </Card>
                  );
                })}
              </TabsContent>

              <TabsContent value="recepciones" className="mt-4">
                <RecepcionesTab requisicionId={requisicionId} />
              </TabsContent>
            </Tabs>
          )}
        </div>

        {!cargando && !fallo && (
          <div className="flex min-h-16 shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t bg-card px-4 py-3 sm:px-6">
            <p className="text-sm font-medium" aria-live="polite">
              {paso.mensaje}
            </p>
            {accion && (
              <Button
                className="w-full sm:w-auto"
                onClick={() => irA(accion.etapa, accion.nuevaSolicitud)}
              >
                {accion.etiqueta}
              </Button>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function DatoRequisicion({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="flex gap-1.5">
      <dt className="text-muted-foreground">{etiqueta}</dt>
      <dd className="font-medium">{valor}</dd>
    </div>
  );
}

function FechaRequerida({ fecha, recibido }: { fecha: string | null; recibido: boolean }) {
  if (!fecha) return <span className="text-muted-foreground">—</span>;
  const dias = diasDesde(fecha);
  return (
    <span className="inline-flex items-center gap-2 tabular-nums">
      {formatFechaCivil(fecha)}
      {!recibido && dias > 0 && (
        <span className="text-xs font-medium text-rose-700">
          Venció hace {dias} {dias === 1 ? "día" : "días"}
        </span>
      )}
      {!recibido && dias === 0 && (
        <span className="text-xs font-medium text-amber-800">Vence hoy</span>
      )}
    </span>
  );
}

function OCPagosPanel({
  ocId,
  ocFolio,
  saldoPendiente,
  puedePagar,
  puedeCancelar,
  onChange,
}: {
  ocId: string;
  ocFolio: string;
  saldoPendiente: number;
  puedePagar: boolean;
  puedeCancelar: boolean;
  onChange: () => void;
}) {
  const confirm = useConfirm();
  const fetchPagos = useServerFn(listPagosOC);
  const cancelarFn = useServerFn(cancelarPagoOC);
  const [openDialog, setOpenDialog] = useState(false);
  // Una OC ya liquidada también puede tener facturas pendientes de un pago urgente.
  const puedeSubirFacturas = usePermisos().can("cxp.registrar_pago");
  const [pagoFacturas, setPagoFacturas] = useState<any>(null);
  const qc = useQueryClient();

  const pagosQ = useQuery({
    queryKey: ["pagos-oc", ocId],
    queryFn: () => fetchPagos({ data: { ocId } }),
  });
  const pagos: any[] = pagosQ.data ?? [];

  const cancelMut = useMutation({
    mutationFn: (pagoId: string) => cancelarFn({ data: { pagoId } }),
    onSuccess: () => {
      toast.success("Pago cancelado");
      invalidarFacturas(qc);
      qc.invalidateQueries({ queryKey: ["cuentas-activas"] });
      onChange();
    },
    onError: (e: any) => toast.error(e?.message ?? "Error"),
  });

  return (
    <div className="border-t pt-3 space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold flex items-center gap-1">
          <Wallet className="size-4" /> Pagos
        </p>
        {puedePagar && (
          <Button size="sm" onClick={() => setOpenDialog(true)}>
            Registrar pago
          </Button>
        )}
      </div>

      {pagos.length === 0 ? (
        <p className="text-xs text-muted-foreground">Sin pagos registrados.</p>
      ) : (
        <div className="border rounded-md overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Cuenta</TableHead>
                <TableHead>Método</TableHead>
                <TableHead>Ref.</TableHead>
                <TableHead className="text-right">Monto</TableHead>
                <TableHead>Facturas</TableHead>
                {puedeCancelar && <TableHead></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {pagos.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>{formatFechaCivil(p.fecha)}</TableCell>
                  <TableCell>{p.cuenta?.nombre}</TableCell>
                  <TableCell className="capitalize">{p.metodo}</TableCell>
                  <TableCell className="text-xs">{p.referencia ?? "—"}</TableCell>
                  <TableCell className="text-right font-medium">{mxn(Number(p.monto))}</TableCell>
                  <TableCell>
                    <FacturasPagoCelda
                      estatus={p.factura_estatus}
                      facturas={p.facturas}
                      onSubir={puedeSubirFacturas ? () => setPagoFacturas(p) : undefined}
                    />
                  </TableCell>
                  {puedeCancelar && (
                    <TableCell>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Cancelar pago"
                        title="Cancelar pago"
                        onClick={async () => {
                          const confirmed = await confirm({
                            title: "¿Cancelar este pago?",
                            description: "Se revertirá el saldo de la cuenta y de la OC.",
                            confirmLabel: "Cancelar pago",
                            destructive: true,
                          });
                          if (confirmed) {
                            cancelMut.mutate(p.id);
                          }
                        }}
                      >
                        <Trash2 className="size-4 text-rose-600" />
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {pagoFacturas && (
        <SubirFacturasPagoDialog
          pago={{ ...pagoFacturas, monto: Number(pagoFacturas.monto) }}
          onClose={() => setPagoFacturas(null)}
        />
      )}

      <RegistrarPagoOCDialog
        ocId={ocId}
        ocFolio={ocFolio}
        saldoPendiente={saldoPendiente}
        open={openDialog}
        onOpenChange={setOpenDialog}
        onSaved={() => {
          qc.invalidateQueries({ queryKey: ["pagos-oc", ocId] });
          qc.invalidateQueries({ queryKey: ["cuentas-activas"] });
          onChange();
        }}
      />
    </div>
  );
}

function OCRecepcionButton({ ocId, onSaved }: { ocId: string; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        Registrar recepción
      </Button>
      {open && (
        <RecepcionDialog
          ocId={ocId}
          open={open}
          onOpenChange={(o) => {
            setOpen(o);
            if (!o) {
              qc.invalidateQueries({ queryKey: ["almacen"] });
              onSaved();
            }
          }}
        />
      )}
    </>
  );
}
