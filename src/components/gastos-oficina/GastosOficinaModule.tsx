"use client";

import { useState } from "react";
import { useServerFn } from "@/lib/server-fn/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/lib/toast";
import {
  Plus,
  Receipt,
  Users,
  History,
  Check,
  X,
  Ban,
  CalendarPlus,
  ArrowRight,
} from "lucide-react";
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
import { TooltipProvider } from "@/components/ui/tooltip";
import { useConfirm } from "@/hooks/useConfirm";
import { TruncatedCell } from "@/components/pagos/TruncatedCell";
import { formatMXN, formatDate } from "@/lib/format";
import { useEffectiveRoles } from "@/stores/auth";
import {
  listGastosOficina,
  aprobarGastoOficina,
  rechazarGastoOficina,
  cancelarGastoOficina,
  listPersonalOficina,
  type GastoOficinaRow,
  type GastoOficinaEstatus,
} from "@/lib/api-client/gastos-oficina.functions";
import { NuevoGastoOficinaDialog } from "./NuevoGastoOficinaDialog";
import { GestionarPersonalOficinaDialog } from "./GestionarPersonalOficinaDialog";
import { GenerarNominaOficinaDialog } from "./GenerarNominaOficinaDialog";
import { RechazarGastoDialog } from "./RechazarGastoDialog";

const TIPO_LABEL: Record<string, string> = {
  nomina_oficina: "Nómina oficina",
  servicio: "Servicio",
  papeleria: "Papelería",
  otro: "Otro",
};

const ESTATUS_BADGE: Record<GastoOficinaEstatus, string> = {
  pendiente_aprobacion: "bg-amber-100 text-amber-800",
  aprobada: "bg-sky-100 text-sky-800",
  rechazada: "bg-rose-100 text-rose-800",
  pagada: "bg-emerald-100 text-emerald-800",
  cancelada: "bg-slate-200 text-slate-700",
};

const ESTATUS_LABEL: Record<GastoOficinaEstatus, string> = {
  pendiente_aprobacion: "Pendiente",
  aprobada: "Aprobada · por pagar",
  rechazada: "Rechazada",
  pagada: "Pagada",
  cancelada: "Cancelada",
};

export function GastosOficinaModule() {
  const confirm = useConfirm();
  const roles = useEffectiveRoles();
  const canApprove = roles.includes("director") || roles.includes("administrativo");
  const qc = useQueryClient();
  const [tab, setTab] = useState("solicitudes");
  const [nuevoOpen, setNuevoOpen] = useState(false);
  const [personalOpen, setPersonalOpen] = useState(false);
  const [nominaOpen, setNominaOpen] = useState(false);
  const [rechazarTarget, setRechazarTarget] = useState<GastoOficinaRow | null>(null);

  const fetchSolicitudes = useServerFn(listGastosOficina);
  const fetchHistorico = useServerFn(listGastosOficina);
  const fetchPersonal = useServerFn(listPersonalOficina);
  const aprobar = useServerFn(aprobarGastoOficina);
  const cancelar = useServerFn(cancelarGastoOficina);

  const solicitudesQ = useQuery({
    queryKey: ["gastos-oficina", "activas"],
    queryFn: () => fetchSolicitudes({ data: { estatus: ["pendiente_aprobacion", "aprobada"] } }),
  });

  const historicoQ = useQuery({
    queryKey: ["gastos-oficina", "historico"],
    queryFn: () => fetchHistorico({ data: { estatus: ["pagada", "rechazada", "cancelada"] } }),
    enabled: tab === "historico",
  });

  const personalQ = useQuery({
    queryKey: ["gastos-oficina", "personal"],
    queryFn: () => fetchPersonal(),
    enabled: tab === "personal",
  });

  const solicitudes = solicitudesQ.data ?? [];
  const pendientes = solicitudes.filter(
    (solicitud) => solicitud.estatus === "pendiente_aprobacion",
  );
  const aprobadas = solicitudes.filter((solicitud) => solicitud.estatus === "aprobada");

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["gastos-oficina"] });
    qc.invalidateQueries({ queryKey: ["saldos-proveedores"] });
  };

  const handleAprobar = async (id: string) => {
    try {
      await aprobar({ data: { id } });
      toast.success("Gasto aprobado y cuenta por pagar creada");
      invalidate();
    } catch (e: any) {
      toast.error(e.message ?? "Error al aprobar");
    }
  };

  const handleCancelar = async (id: string) => {
    const confirmed = await confirm({
      title: "¿Cancelar esta solicitud?",
      description: "La solicitud quedará cancelada y ya no podrá aprobarse.",
      confirmLabel: "Cancelar solicitud",
      destructive: true,
    });
    if (!confirmed) return;

    try {
      await cancelar({ data: { id } });
      toast.success("Solicitud cancelada");
      invalidate();
    } catch (e: any) {
      toast.error(e.message ?? "Error al cancelar");
    }
  };

  return (
    <TooltipProvider>
      <div className="space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Gastos de oficina</h1>
          </div>
          <div className="flex gap-2">
            <Button onClick={() => setNuevoOpen(true)} size="sm">
              <Plus className="h-4 w-4 mr-1" /> Nuevo gasto
            </Button>
          </div>
        </header>

        <Card className="p-4 sm:p-5">
          <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Solicitudes activas
          </div>
          {solicitudesQ.isLoading ? (
            <p className="mt-2 text-sm text-muted-foreground">Cargando…</p>
          ) : solicitudesQ.isError ? (
            <p role="alert" className="mt-2 text-sm text-destructive">
              No se pudieron cargar las solicitudes.
            </p>
          ) : (
            <>
              <div className="mt-1 text-2xl font-semibold tabular-nums">
                {formatMXN(
                  solicitudes.reduce((total, solicitud) => total + Number(solicitud.monto), 0),
                )}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Monto de solicitudes pendientes y aprobadas por pagar
              </p>
              <div className="mt-4 grid grid-cols-2 gap-4 border-t pt-4">
                <div>
                  <div className="text-xs text-muted-foreground">Pendientes de aprobación</div>
                  <div className="mt-1 font-semibold tabular-nums">{pendientes.length}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Aprobadas por pagar</div>
                  <div className="mt-1 font-semibold tabular-nums">{aprobadas.length}</div>
                </div>
              </div>
            </>
          )}
        </Card>

        <Tabs value={tab} onValueChange={setTab}>
          <h2 className="mb-3 text-sm font-semibold">¿Qué quieres revisar?</h2>
          <TabsList
            aria-label="Secciones de gastos de oficina"
            className="grid h-auto w-full max-w-none grid-cols-1 gap-3 overflow-visible bg-transparent p-0 sm:grid-cols-3"
          >
            <TabsTrigger
              value="solicitudes"
              className="h-auto min-w-0 flex-col items-start gap-2 whitespace-normal rounded-xl border bg-card p-4 text-left data-[state=active]:border-primary data-[state=active]:bg-primary/5 data-[state=active]:shadow-none"
            >
              <span className="flex w-full items-center justify-between">
                <Receipt className="h-5 w-5 text-primary-ink" />
                <ArrowRight className="h-4 w-4" />
              </span>
              <span className="font-semibold">Solicitudes</span>
              <span className="text-xs font-normal text-muted-foreground">
                {solicitudesQ.isLoading
                  ? "Cargando…"
                  : solicitudesQ.isError
                    ? "No se pudieron cargar"
                    : `${solicitudes.length} activas · ${pendientes.length} pendientes de aprobación`}
              </span>
            </TabsTrigger>
            <TabsTrigger
              value="personal"
              className="h-auto min-w-0 flex-col items-start gap-2 whitespace-normal rounded-xl border bg-card p-4 text-left data-[state=active]:border-primary data-[state=active]:bg-primary/5 data-[state=active]:shadow-none"
            >
              <span className="flex w-full items-center justify-between">
                <Users className="h-5 w-5 text-primary-ink" />
                <ArrowRight className="h-4 w-4" />
              </span>
              <span className="font-semibold">Personal de oficina</span>
              <span className="text-xs font-normal text-muted-foreground">
                {personalQ.isError
                  ? "No se pudo cargar"
                  : personalQ.data
                    ? `${personalQ.data.length} personas registradas`
                    : "Consulta el personal y la nómina"}
              </span>
            </TabsTrigger>
            <TabsTrigger
              value="historico"
              className="h-auto min-w-0 flex-col items-start gap-2 whitespace-normal rounded-xl border bg-card p-4 text-left data-[state=active]:border-primary data-[state=active]:bg-primary/5 data-[state=active]:shadow-none"
            >
              <span className="flex w-full items-center justify-between">
                <History className="h-5 w-5 text-primary-ink" />
                <ArrowRight className="h-4 w-4" />
              </span>
              <span className="font-semibold">Histórico</span>
              <span className="text-xs font-normal text-muted-foreground">
                {historicoQ.isError
                  ? "No se pudo cargar"
                  : historicoQ.data
                    ? `${historicoQ.data.length} movimientos`
                    : "Consulta los movimientos finalizados"}
              </span>
            </TabsTrigger>
          </TabsList>

          {/* SOLICITUDES */}
          <TabsContent value="solicitudes" className="mt-4 space-y-3">
            {!solicitudesQ.isLoading && !solicitudesQ.isError && solicitudes.length === 0 ? (
              <Card className="p-6 text-center">
                <Receipt className="mx-auto h-6 w-6 text-muted-foreground" />
                <p className="mt-3 font-medium">Aún no hay solicitudes activas</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Los gastos pendientes de aprobación o pago aparecerán aquí.
                </p>
              </Card>
            ) : (
              <Card className="overflow-hidden">
                <Table className="table-fixed w-full min-w-[1200px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-32">Folio</TableHead>
                      <TableHead className="w-28">Fecha</TableHead>
                      <TableHead className="w-32">Tipo</TableHead>
                      <TableHead>Concepto</TableHead>
                      <TableHead className="w-48">Beneficiario</TableHead>
                      <TableHead className="w-32 text-right">Monto</TableHead>
                      <TableHead className="w-40">Estatus</TableHead>
                      <TableHead className="w-44 text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {solicitudesQ.isLoading && (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center text-muted-foreground">
                          Cargando…
                        </TableCell>
                      </TableRow>
                    )}
                    {solicitudesQ.isError && (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center text-muted-foreground">
                          No se pudieron cargar las solicitudes. Intenta nuevamente.
                        </TableCell>
                      </TableRow>
                    )}
                    {(solicitudesQ.data ?? []).map((r) => {
                      const beneficiario = r.beneficiario_nombre ?? r.proveedor_nombre ?? "—";
                      const esPropia = false; // sin chequeo; cancelación abierta a admin
                      return (
                        <TableRow key={r.id}>
                          <TableCell>
                            <TruncatedCell>{r.folio}</TruncatedCell>
                          </TableCell>
                          <TableCell>
                            <TruncatedCell>{formatDate(r.fecha_gasto)}</TruncatedCell>
                          </TableCell>
                          <TableCell>
                            <TruncatedCell>{TIPO_LABEL[r.tipo]}</TruncatedCell>
                          </TableCell>
                          <TableCell>
                            <TruncatedCell
                              title={r.notas ? `${r.concepto} — ${r.notas}` : r.concepto}
                            >
                              {r.concepto}
                            </TruncatedCell>
                          </TableCell>
                          <TableCell>
                            <TruncatedCell>{beneficiario}</TruncatedCell>
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            <TruncatedCell className="text-right">
                              {formatMXN(r.monto)}
                            </TruncatedCell>
                          </TableCell>
                          <TableCell>
                            <Badge className={ESTATUS_BADGE[r.estatus]} variant="secondary">
                              {ESTATUS_LABEL[r.estatus]}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1">
                              {r.estatus === "pendiente_aprobacion" && canApprove && (
                                <>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => handleAprobar(r.id)}
                                    title="Aprobar"
                                  >
                                    <Check className="h-4 w-4 text-emerald-600" />
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => setRechazarTarget(r)}
                                    title="Rechazar"
                                  >
                                    <X className="h-4 w-4 text-rose-600" />
                                  </Button>
                                </>
                              )}
                              {r.estatus === "pendiente_aprobacion" && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleCancelar(r.id)}
                                  title="Cancelar"
                                >
                                  <Ban className="h-4 w-4 text-slate-500" />
                                </Button>
                              )}
                              {r.estatus === "aprobada" && (
                                <span className="text-xs text-muted-foreground">
                                  → Cuentas por pagar
                                </span>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </Card>
            )}

          </TabsContent>

          {/* PERSONAL */}
          <TabsContent value="personal" className="mt-4 space-y-3">
            <div className="flex flex-wrap justify-end gap-2">
              {canApprove && (
                <>
                  <Button size="sm" variant="outline" onClick={() => setPersonalOpen(true)}>
                    <Users className="h-4 w-4 mr-1" /> Gestionar personal
                  </Button>
                  <Button size="sm" onClick={() => setNominaOpen(true)}>
                    <CalendarPlus className="h-4 w-4 mr-1" /> Generar nómina semanal
                  </Button>
                </>
              )}
            </div>
            {!personalQ.isLoading && !personalQ.isError && (personalQ.data ?? []).length === 0 ? (
              <Card className="p-6 text-center">
                <Users className="mx-auto h-6 w-6 text-muted-foreground" />
                <p className="mt-3 font-medium">Aún no hay personal de oficina</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {canApprove
                    ? "Usa Gestionar personal para agregarlo."
                    : "El personal registrado aparecerá aquí."}
                </p>
              </Card>
            ) : (
              <Card className="overflow-hidden">
                <Table className="table-fixed w-full min-w-[640px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nombre</TableHead>
                      <TableHead className="w-44">Puesto</TableHead>
                      <TableHead className="w-40 text-right">Sueldo semanal</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {personalQ.isLoading && (
                      <TableRow>
                        <TableCell colSpan={3} className="text-center text-muted-foreground">
                          Cargando…
                        </TableCell>
                      </TableRow>
                    )}
                    {personalQ.isError && (
                      <TableRow>
                        <TableCell colSpan={3} className="text-center text-muted-foreground">
                          No se pudo cargar el personal. Intenta nuevamente.
                        </TableCell>
                      </TableRow>
                    )}
                    {(personalQ.data ?? []).map((p) => (
                      <TableRow key={p.id}>
                        <TableCell>
                          <TruncatedCell>{p.nombre_completo}</TruncatedCell>
                        </TableCell>
                        <TableCell>
                          <TruncatedCell>{p.puesto ?? "—"}</TruncatedCell>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          <TruncatedCell className="text-right">
                            {p.sueldo_periodo != null ? formatMXN(p.sueldo_periodo) : "—"}
                          </TruncatedCell>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Card>
            )}
          </TabsContent>

          {/* HISTÓRICO */}
          <TabsContent value="historico" className="mt-4 space-y-3">
            {!historicoQ.isLoading &&
            !historicoQ.isError &&
            (historicoQ.data ?? []).length === 0 ? (
              <Card className="p-6 text-center">
                <History className="mx-auto h-6 w-6 text-muted-foreground" />
                <p className="mt-3 font-medium">Aún no hay movimientos en el histórico</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Los gastos pagados, rechazados o cancelados aparecerán aquí.
                </p>
              </Card>
            ) : (
              <Card className="overflow-hidden">
                <Table className="table-fixed w-full min-w-[1000px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-32">Folio</TableHead>
                      <TableHead className="w-28">Fecha</TableHead>
                      <TableHead className="w-32">Tipo</TableHead>
                      <TableHead>Concepto</TableHead>
                      <TableHead className="w-48">Beneficiario</TableHead>
                      <TableHead className="w-32 text-right">Monto</TableHead>
                      <TableHead className="w-32">Estatus</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {historicoQ.isLoading && (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center text-muted-foreground">
                          Cargando…
                        </TableCell>
                      </TableRow>
                    )}
                    {historicoQ.isError && (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center text-muted-foreground">
                          No se pudo cargar el histórico. Intenta nuevamente.
                        </TableCell>
                      </TableRow>
                    )}
                    {(historicoQ.data ?? []).map((r) => {
                      const beneficiario = r.beneficiario_nombre ?? r.proveedor_nombre ?? "—";
                      return (
                        <TableRow key={r.id}>
                          <TableCell>
                            <TruncatedCell>{r.folio}</TruncatedCell>
                          </TableCell>
                          <TableCell>
                            <TruncatedCell>{formatDate(r.fecha_gasto)}</TruncatedCell>
                          </TableCell>
                          <TableCell>
                            <TruncatedCell>{TIPO_LABEL[r.tipo]}</TruncatedCell>
                          </TableCell>
                          <TableCell>
                            <TruncatedCell
                              title={
                                r.motivo_rechazo
                                  ? `${r.concepto} — Rechazo: ${r.motivo_rechazo}`
                                  : r.concepto
                              }
                            >
                              {r.concepto}
                            </TruncatedCell>
                          </TableCell>
                          <TableCell>
                            <TruncatedCell>{beneficiario}</TruncatedCell>
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            <TruncatedCell className="text-right">
                              {formatMXN(r.monto)}
                            </TruncatedCell>
                          </TableCell>
                          <TableCell>
                            <Badge className={ESTATUS_BADGE[r.estatus]} variant="secondary">
                              {ESTATUS_LABEL[r.estatus]}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </Card>
            )}
          </TabsContent>
        </Tabs>

        <NuevoGastoOficinaDialog
          open={nuevoOpen}
          onOpenChange={setNuevoOpen}
          onCreated={invalidate}
        />
        <GestionarPersonalOficinaDialog
          open={personalOpen}
          onOpenChange={setPersonalOpen}
          onChanged={invalidate}
        />
        <GenerarNominaOficinaDialog
          open={nominaOpen}
          onOpenChange={setNominaOpen}
          onGenerated={invalidate}
        />
        <RechazarGastoDialog
          gasto={rechazarTarget}
          onOpenChange={(o: boolean) => {
            if (!o) setRechazarTarget(null);
          }}
          onDone={invalidate}
        />
      </div>
    </TooltipProvider>
  );
}
