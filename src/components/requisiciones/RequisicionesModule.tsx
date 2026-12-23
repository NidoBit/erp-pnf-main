"use client";

import { useMemo, useState } from "react";
import { useServerFn } from "@/lib/server-fn/client";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import {
  Plus,
  FileText,
  ShieldCheck,
  ChevronRight,
  ChevronDown,
  Pencil,
  Trash2,
} from "lucide-react";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  listRequisiciones,
  eliminarBorradorRequisicion,
} from "@/lib/api-client/requisiciones.functions";
import { ESTATUS_META, type RequisicionEstatus } from "./constants";
import { NuevaRequisicionSheet } from "./NuevaRequisicionSheet";
import { CotizacionSheet, type CotizacionTab } from "./CotizacionSheet";
import { useEffectiveRoles } from "@/stores/auth";
import { usePermisos } from "@/hooks/usePermisos";
import { useConfirm } from "@/hooks/useConfirm";
import { formatDate } from "@/lib/format";
import { fechaCivil } from "@/lib/fecha-civil";

interface Props {
  obraId: string;
}

export function RequisicionesModule({ obraId }: Props) {
  const confirm = useConfirm();
  const roles = useEffectiveRoles();
  void roles;
  const { can } = usePermisos();
  const puedeCrear = can("requisiciones.crear");
  const puedeRevisar = can("requisiciones.aprobar") || can("requisiciones.rechazar");
  const puedeCotizar = can("cotizaciones.gestionar");
  const puedeCrearOC = can("oc.crear");
  const puedeGestionar = puedeCotizar || puedeCrearOC;
  const puedeVerOC = can("requisiciones.ver_oc") || can("oc.autorizar") || can("oc.cancelar");
  const usarVistaTabla = puedeGestionar || puedeVerOC;

  const [tab, setTab] = useState<"activas" | "historial">("activas");
  const [openNueva, setOpenNueva] = useState(false);
  const [borradorEnEdicion, setBorradorEnEdicion] = useState<string | null>(null);
  const [cotizacion, setCotizacion] = useState<{
    id: string;
    tab: CotizacionTab;
    readOnly?: boolean;
  } | null>(null);
  const abrirVisor = (id: string) => setCotizacion({ id, tab: "requisicion", readOnly: true });
  const [expandidos, setExpandidos] = useState<Set<string>>(new Set());
  const qc = useQueryClient();
  const eliminarBorradorFn = useServerFn(eliminarBorradorRequisicion);
  const eliminarBorrador = useMutation({
    mutationFn: (id: string) => eliminarBorradorFn({ data: { id } }),
    onSuccess: () => {
      toast.success("Borrador eliminado");
      qc.invalidateQueries({ queryKey: ["requisiciones", obraId] });
      qc.invalidateQueries({ queryKey: ["pendientes"] });
    },
    onError: (e: any) => toast.error(e?.message ?? "Error al eliminar"),
  });
  const abrirBorrador = (id: string) => {
    setBorradorEnEdicion(id);
    setOpenNueva(true);
  };
  const toggleExpand = (id: string) => {
    setExpandidos((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const formatDateShort = (d: string | Date | null | undefined) => {
    if (!d) return "";
    const date = typeof d === "string" ? fechaCivil(d) : d;
    if (isNaN(date.getTime())) return "";
    const dd = String(date.getDate()).padStart(2, "0");
    const mm = String(date.getMonth() + 1).padStart(2, "0");
    const yy = String(date.getFullYear()).slice(-2);
    return `${dd}/${mm}/${yy}`;
  };

  const fetchList = useServerFn(listRequisiciones);
  const activasQ = useQuery({
    queryKey: ["requisiciones", obraId, "activas"],
    queryFn: () => fetchList({ data: { obraId, soloActivas: true } }),
  });
  const historialQ = useQuery({
    queryKey: ["requisiciones", obraId, "historial"],
    queryFn: () => fetchList({ data: { obraId, soloActivas: false } }),
    enabled: tab === "historial",
  });

  const activas = useMemo(() => activasQ.data ?? [], [activasQ.data]);
  const historial = useMemo(() => historialQ.data ?? [], [historialQ.data]);

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Requisiciones</h1>

        </div>
        {puedeCrear && (
          <Button
            onClick={() => {
              setBorradorEnEdicion(null);
              setOpenNueva(true);
            }}
            className="shrink-0"
          >
            <Plus className="size-4 mr-1" /> Nueva
          </Button>
        )}
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as any)}>
        <TabsList className="grid grid-cols-2 w-full">
          <TabsTrigger value="activas">Activas</TabsTrigger>
          <TabsTrigger value="historial">Historial</TabsTrigger>
        </TabsList>

        <TabsContent value="activas" className="space-y-3 mt-4">
          {activasQ.isLoading && <p className="text-sm text-muted-foreground">Cargando…</p>}
          {!activasQ.isLoading && activas.length === 0 && (
            <Card className="p-8 text-center">
              <FileText className="size-10 mx-auto text-muted-foreground mb-2" />
              <p className="text-sm text-muted-foreground">Sin requisiciones activas</p>
            </Card>
          )}

          {usarVistaTabla && activas.length > 0 && (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40 border-b border-border hover:bg-muted/40">
                      <TableHead className="py-2.5 pl-4 text-xs font-semibold uppercase tracking-wider w-[110px] text-muted-foreground">
                        Folio
                      </TableHead>
                      <TableHead className="py-2.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Solicitante
                      </TableHead>
                      <TableHead className="hidden md:table-cell py-2.5 text-xs font-semibold uppercase tracking-wider text-center text-muted-foreground w-[60px]">
                        Ins.
                      </TableHead>
                      <TableHead className="py-2.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground w-[120px]">
                        Fecha req.
                      </TableHead>
                      <TableHead className="py-2.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground w-[150px]">
                        Estatus
                      </TableHead>
                      <TableHead className="py-2.5 pr-4 text-xs font-semibold uppercase tracking-wider text-right text-muted-foreground w-[100px]">
                        Acción
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {activas.map((r: any) => {
                      const meta = ESTATUS_META[r.estatus as RequisicionEstatus];
                      const items = r.items ?? [];
                      const fechas = items
                        .map((it: any) => it.fecha_requerida)
                        .filter(Boolean)
                        .map((d: string) => fechaCivil(d).getTime());
                      const minF = fechas.length > 0 ? Math.min(...fechas) : null;
                      const daysLeft = minF !== null ? Math.ceil((minF - Date.now()) / 86400000) : null;
                      const urgent = daysLeft !== null && daysLeft <= 3;
                      const estatus = r.estatus as RequisicionEstatus;
                      const esBorrador = estatus === "borrador";
                      const handleRowClick = () => {
                        if (esBorrador) return abrirBorrador(r.id);
                        if ((estatus === "enviada" || estatus === "en_cotizacion") && puedeCotizar) {
                          return setCotizacion({ id: r.id, tab: "requisicion" });
                        }
                        if (puedeVerOC) return setCotizacion({ id: r.id, tab: "ocs" });
                        return abrirVisor(r.id);
                      };

                      // Derive action label
                      const accionLabel: string | null = (() => {
                        if (esBorrador) return "Editar";
                        if ((estatus === "enviada" || estatus === "en_cotizacion") && puedeCotizar) return "Cotizar";
                        if (estatus === "pendiente_autorizacion" && puedeRevisar) return "Revisar";
                        if (estatus === "oc_generada" && puedeVerOC) return "Ver OC";
                        if (puedeVerOC || puedeCotizar) return "Abrir";
                        return null;
                      })();

                      const accionVariant = (() => {
                        if (estatus === "en_cotizacion") return "default" as const;
                        if (estatus === "enviada" && puedeCotizar) return "default" as const;
                        return "outline" as const;
                      })();

                      return (
                        <TableRow
                          key={r.id}
                          className="cursor-pointer border-b border-border/60 last:border-0 hover:bg-muted/30 transition-colors group"
                          onClick={handleRowClick}
                        >
                          {/* Folio */}
                          <TableCell className="py-3 pl-4 align-middle">
                            <span className={`font-mono text-xs font-semibold tracking-wide ${esBorrador ? "text-muted-foreground italic" : "text-foreground"}`}>
                              {esBorrador ? "Borrador" : r.folio}
                            </span>
                          </TableCell>

                          {/* Solicitante */}
                          <TableCell className="py-3 align-middle">
                            <div className="flex flex-col gap-0.5">
                              <span className="text-sm font-medium text-foreground leading-tight truncate max-w-[220px]">
                                {r.solicitante?.nombre_completo ?? "—"}
                              </span>
                              {items.length > 0 && (
                                <span className="text-xs text-muted-foreground">
                                  {items.length} {items.length === 1 ? "insumo" : "insumos"}
                                  {items[0]?.insumo?.nombre && (
                                    <> · <span className="truncate">{items[0].insumo.nombre}{items[0].insumo.estatus === "pendiente" ? " (en espera de autorización)" : items[0].insumo.estatus === "rechazado" ? " (rechazado)" : ""}{items.length > 1 ? ` +${items.length - 1}` : ""}</span></>
                                  )}
                                </span>
                              )}
                            </div>
                          </TableCell>

                          {/* # insumos */}
                          <TableCell className="hidden md:table-cell py-3 text-center align-middle">
                            <span className="text-sm tabular-nums text-muted-foreground">{items.length}</span>
                          </TableCell>

                          {/* Fecha requerida */}
                          <TableCell className="py-3 align-middle whitespace-nowrap">
                            {minF === null ? (
                              <span className="text-muted-foreground text-sm">—</span>
                            ) : (
                              <div className="flex flex-col gap-0.5">
                                <span className={`text-sm tabular-nums ${urgent ? "font-semibold text-rose-700 dark:text-rose-400" : "text-foreground"}`}>
                                  {formatDate(new Date(minF).toISOString())}
                                </span>
                                {urgent && (
                                  <span className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                                    {daysLeft === 0 ? "Hoy" : daysLeft < 0 ? "Vencida" : `${daysLeft}d`}
                                  </span>
                                )}
                              </div>
                            )}
                          </TableCell>

                          {/* Estatus */}
                          <TableCell className="py-3 align-middle">
                            <Badge className={`${meta.badge} border-0 text-xs px-2 py-0.5 font-medium`}>
                              {meta.label}
                            </Badge>
                          </TableCell>

                          {/* Acción */}
                          <TableCell className="py-3 pr-4 text-right align-middle">
                            <div className="flex items-center justify-end gap-1.5">
                              {accionLabel && (
                                <Button
                                  size="sm"
                                  variant={accionVariant}
                                  className="h-7 px-3 text-xs opacity-0 group-hover:opacity-100 transition-opacity focus-visible:opacity-100"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleRowClick();
                                  }}
                                >
                                  {accionLabel}
                                </Button>
                              )}
                              {esBorrador && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity focus-visible:opacity-100"
                                  disabled={eliminarBorrador.isPending}
                                  onClick={async (e) => {
                                    e.stopPropagation();
                                    const confirmed = await confirm({
                                      title: "¿Eliminar este borrador?",
                                      description:
                                        "El borrador y sus partidas se eliminarán permanentemente.",
                                      confirmLabel: "Eliminar",
                                      destructive: true,
                                    });
                                    if (confirmed) eliminarBorrador.mutate(r.id);
                                  }}
                                  aria-label="Eliminar borrador"
                                >
                                  <Trash2 className="size-3.5" />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </Card>
          )}

          {!usarVistaTabla &&
            activas.map((r: any) => {
              const meta = ESTATUS_META[r.estatus as RequisicionEstatus];
              const esBorrador = r.estatus === "borrador";
              const mostrarRevisar = puedeRevisar && r.estatus === "pendiente_autorizacion";
              const isExpanded = expandidos.has(r.id);
              const items = r.items ?? [];
              return (
                <Card
                  key={r.id}
                  className={`p-3 cursor-pointer hover:border-primary/40 transition-colors ${esBorrador ? "border-dashed" : ""}`}
                  onClick={() => (esBorrador ? abrirBorrador(r.id) : abrirVisor(r.id))}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                      <button
                        type="button"
                        className="shrink-0 p-0.5 -ml-0.5 rounded hover:bg-muted text-muted-foreground"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleExpand(r.id);
                        }}
                        aria-label={isExpanded ? "Colapsar" : "Expandir"}
                      >
                        {isExpanded ? (
                          <ChevronDown className="size-4" />
                        ) : (
                          <ChevronRight className="size-4" />
                        )}
                      </button>
                      <p className="text-sm min-w-0 truncate">
                        <span className="font-semibold text-foreground">
                          {esBorrador ? "Borrador" : r.folio}
                        </span>
                        <span className="text-muted-foreground">
                          {" "}
                          · {formatDate(r.created_at)} · {items.length} insumos
                          {r.solicitante?.nombre_completo
                            ? ` · ${r.solicitante.nombre_completo}`
                            : ""}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge className={`${meta.badge} border-0 text-xs px-2 py-0.5`}>
                        {meta.label}
                      </Badge>
                      {esBorrador && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-xs"
                            onClick={(e) => {
                              e.stopPropagation();
                              abrirBorrador(r.id);
                            }}
                          >
                            <Pencil className="size-3.5 mr-1" />
                            Editar
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 w-8 p-0 text-destructive"
                            disabled={eliminarBorrador.isPending}
                            onClick={async (e) => {
                              e.stopPropagation();
                              const confirmed = await confirm({
                                title: "¿Eliminar este borrador?",
                                description:
                                  "El borrador y sus partidas se eliminarán permanentemente.",
                                confirmLabel: "Eliminar",
                                destructive: true,
                              });
                              if (confirmed) eliminarBorrador.mutate(r.id);
                            }}
                            aria-label="Eliminar borrador"
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </>
                      )}
                      {mostrarRevisar && (
                        <Button
                          size="sm"
                          className="h-7 px-2 text-xs"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCotizacion({ id: r.id, tab: "comparativa" });
                          }}
                        >
                          <ShieldCheck className="size-3.5 mr-1" />
                          Revisar
                        </Button>
                      )}
                    </div>
                  </div>
                  {isExpanded && (
                    <div className="mt-2 pl-6 space-y-1.5" onClick={(e) => e.stopPropagation()}>
                      <div className="flex flex-wrap gap-1.5">
                        {items.slice(0, 6).map((it: any) => (
                          <button
                            type="button"
                            key={it.id}
                            className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-md bg-muted text-foreground cursor-pointer hover:bg-muted/80 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring text-left"
                            onClick={() => abrirVisor(r.id)}
                          >
                            <strong>{Number(it.cantidad)}</strong> {it.insumo?.unidad}
                            <span className="text-muted-foreground">·</span>
                            <span className="truncate max-w-[140px]">{it.insumo?.nombre}</span>
                            {it.insumo?.estatus === "pendiente" && <span className="text-amber-700">(en espera de autorización)</span>}
                            {it.insumo?.estatus === "rechazado" && <span className="text-destructive">(rechazado)</span>}
                            {it.fecha_requerida && (
                              <>
                                <span className="text-muted-foreground">·</span>
                                <span className="text-muted-foreground whitespace-nowrap">
                                  {formatDateShort(it.fecha_requerida)}
                                </span>
                              </>
                            )}
                          </button>
                        ))}
                        {items.length > 6 && (
                          <span className="text-xs text-muted-foreground self-center">
                            +{items.length - 6} más
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </Card>
              );
            })}
        </TabsContent>

        <TabsContent value="historial" className="mt-4">
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 border-b border-border hover:bg-muted/40">
                    <TableHead className="py-2.5 pl-4 text-xs font-semibold uppercase tracking-wider w-[110px] text-muted-foreground">
                      Folio
                    </TableHead>
                    <TableHead className="py-2.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Solicitante
                    </TableHead>
                    <TableHead className="hidden md:table-cell py-2.5 text-xs font-semibold uppercase tracking-wider text-center text-muted-foreground w-[60px]">
                      Ins.
                    </TableHead>
                    <TableHead className="py-2.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground w-[120px]">
                      Fecha
                    </TableHead>
                    <TableHead className="py-2.5 pr-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground w-[150px]">
                      Estatus
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {historial.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-muted-foreground py-10 text-sm">
                        Sin requisiciones en el historial
                      </TableCell>
                    </TableRow>
                  )}
                  {historial.map((r: any) => {
                    const meta = ESTATUS_META[r.estatus as RequisicionEstatus];
                    const handleRowClick = () => {
                      if (puedeVerOC) return setCotizacion({ id: r.id, tab: "ocs" });
                      if (puedeCotizar) return setCotizacion({ id: r.id, tab: "requisicion" });
                      return abrirVisor(r.id);
                    };
                    return (
                      <TableRow
                        key={r.id}
                        className="cursor-pointer border-b border-border/60 last:border-0 hover:bg-muted/30 transition-colors group"
                        onClick={handleRowClick}
                      >
                        <TableCell className="py-3 pl-4 align-middle">
                          <span className="font-mono text-xs font-semibold tracking-wide text-foreground">
                            {r.folio}
                          </span>
                        </TableCell>
                        <TableCell className="py-3 align-middle">
                          <div className="flex flex-col gap-0.5">
                            <span className="text-sm font-medium text-foreground leading-tight truncate max-w-[220px]">
                              {r.solicitante?.nombre_completo ?? "—"}
                            </span>
                            {(r.items?.length ?? 0) > 0 && (
                              <span className="text-xs text-muted-foreground">
                                {r.items.length} {r.items.length === 1 ? "insumo" : "insumos"}
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="hidden md:table-cell py-3 text-center align-middle">
                          <span className="text-sm tabular-nums text-muted-foreground">{r.items?.length ?? 0}</span>
                        </TableCell>
                        <TableCell className="py-3 align-middle whitespace-nowrap">
                          <span className="text-sm text-muted-foreground tabular-nums">
                            {formatDate(r.created_at)}
                          </span>
                        </TableCell>
                        <TableCell className="py-3 pr-4 align-middle">
                          <Badge className={`${meta.badge} border-0 text-xs px-2 py-0.5 font-medium`}>
                            {meta.label}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </Card>
        </TabsContent>
      </Tabs>

      {openNueva && (
        <NuevaRequisicionSheet
          obraId={obraId}
          open={openNueva}
          onOpenChange={(o) => {
            setOpenNueva(o);
            if (!o) setBorradorEnEdicion(null);
          }}
          borradorId={borradorEnEdicion}
        />
      )}
      {cotizacion && (
        <CotizacionSheet
          requisicionId={cotizacion.id}
          initialTab={cotizacion.tab}
          readOnly={cotizacion.readOnly}
          open={!!cotizacion}
          onOpenChange={(o) => !o && setCotizacion(null)}
        />
      )}
    </div>
  );
}

