"use client";

import { useEffectiveRoles } from "@/stores/auth";
import { useEffect, useId, useRef, useState } from "react";
import { useServerFn } from "@/lib/server-fn/client";
import { useNavigate, useSearch } from "@/lib/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  listPresupuestos,
  crearPresupuesto,
  eliminarPresupuesto,
  solicitarAutorizacionPresupuesto,
  autorizarPresupuesto,
  rechazarPresupuesto,
  reabrirPresupuesto,
  getVersionesPresupuestoBase,
} from "@/lib/api-client/presupuestos.functions";
import { usePermisos } from "@/hooks/usePermisos";
import { useAuthStore } from "@/stores/auth";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Plus, FileText, Trash2, Send, Check, X, RotateCcw } from "lucide-react";
import { toast } from "@/lib/toast";
import { CapturaPresupuestoSheet } from "./CapturaPresupuestoSheet";
import { CapturaOrdenCambioSheet } from "./CapturaOrdenCambioSheet";
import { VerPresupuestoSheet } from "./VerPresupuestoSheet";
import { PresupuestoBaseVigente } from "./PresupuestoBaseVigente";
import { formatMXN } from "@/lib/format";
const formatCurrency = formatMXN;

type EstatusPresupuesto = "borrador" | "solicitada" | "autorizado" | "rechazada";

type Presupuesto = {
  id: string;
  tipo: "base" | "adenda";
  numero: number;
  nombre: string;
  descripcion: string | null;
  estatus: EstatusPresupuesto;
  monto_total: number;
  enviado_at?: string | null;
  enviado_por?: string | null;
  autorizado_at: string | null;
  autorizado_por?: string | null;
  rechazado_at?: string | null;
  rechazado_por?: string | null;
  rechazo_motivo?: string | null;
  created_at: string;
};

function estatusLabel(e: EstatusPresupuesto) {
  switch (e) {
    case "borrador":
      return "Borrador";
    case "solicitada":
      return "Solicitada";
    case "autorizado":
      return "Autorizada";
    case "rechazada":
      return "Rechazada";
  }
}

function estatusVariant(
  e: EstatusPresupuesto,
): "default" | "secondary" | "destructive" | "outline" {
  switch (e) {
    case "autorizado":
      return "default";
    case "solicitada":
      return "outline";
    case "rechazada":
      return "destructive";
    default:
      return "secondary";
  }
}

// Sellos de estado (DESIGN.md, Stamp Rule): el naranja queda para las acciones.
function estatusSello(e: EstatusPresupuesto) {
  switch (e) {
    case "autorizado":
      return "border-transparent bg-emerald-100 text-emerald-800 shadow-none hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-200";
    case "solicitada":
      return "border-transparent bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200";
    default:
      return undefined;
  }
}

export function PresupuestoModule({ obraId }: { obraId: string }) {
  const { can } = usePermisos();
  const rolesEfectivos = useEffectiveRoles();
  const userId = useAuthStore((s) => s.userId);

  const qc = useQueryClient();
  const fetchList = useServerFn(listPresupuestos);
  const listQ = useQuery({
    queryKey: ["presupuestos", obraId],
    queryFn: () => fetchList({ data: { obraId } }),
  });

  const search = useSearch({ strict: false }) as { tab?: string; ver?: string };
  const navigate = useNavigate();

  const [creating, setCreating] = useState<null | "adenda">(null);
  const crearOrdenRef = useRef<HTMLButtonElement>(null);
  const [editing, setEditing] = useState<{ id: string; tipo: "base" | "adenda" } | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Presupuesto | null>(null);
  const [rechazando, setRechazando] = useState<Presupuesto | null>(null);
  const [tab, setTab] = useState<string>(search.tab === "adendas" ? "adendas" : "base");

  // Auto-open OC from notification link (?ver=<id>&tab=adendas)
  useEffect(() => {
    if (search.ver) {
      setViewing(search.ver);
      if (search.tab === "adendas") setTab("adendas");
      // Limpiar search params para que cerrar el sheet no lo vuelva a abrir
      navigate({
        to: ".",
        search: (prev: any) => ({ ...prev, ver: undefined, tab: undefined }),
        replace: true,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search.ver]);

  const remove = useServerFn(eliminarPresupuesto);
  const removeM = useMutation({
    mutationFn: remove,
    onSuccess: () => {
      toast.success("Presupuesto eliminado");
      qc.invalidateQueries({ queryKey: ["presupuestos", obraId] });
      setToDelete(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const solicitar = useServerFn(solicitarAutorizacionPresupuesto);
  const solicitarM = useMutation({
    mutationFn: solicitar,
    onSuccess: () => {
      toast.success("Solicitud enviada a autorización");
      qc.invalidateQueries({ queryKey: ["presupuestos", obraId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // Al autorizar una orden de cambio se genera una versión nueva del presupuesto base.
  const invalidarVersionesBase = () => {
    qc.invalidateQueries({ queryKey: ["presupuesto-base-versiones", obraId] });
    qc.invalidateQueries({ queryKey: ["presupuesto-base-version", obraId] });
  };

  const autorizar = useServerFn(autorizarPresupuesto);
  const autorizarM = useMutation({
    mutationFn: autorizar,
    onSuccess: () => {
      toast.success("Presupuesto autorizado");
      qc.invalidateQueries({ queryKey: ["presupuestos", obraId] });
      qc.invalidateQueries({ queryKey: ["presupuesto-vigente", obraId] });
      invalidarVersionesBase();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const reabrir = useServerFn(reabrirPresupuesto);
  const reabrirM = useMutation({
    mutationFn: reabrir,
    onSuccess: () => {
      toast.success("Presupuesto reabierto a borrador");
      qc.invalidateQueries({ queryKey: ["presupuestos", obraId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const crearBase = useServerFn(crearPresupuesto);
  const crearBaseM = useMutation({
    mutationFn: crearBase,
    onSuccess: (res) => {
      toast.success("Presupuesto base creado");
      qc.invalidateQueries({ queryKey: ["presupuestos", obraId] });
      setEditing({ id: res.id, tipo: "base" });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const presupuestos = (listQ.data ?? []) as Presupuesto[];
  const base = presupuestos.find((p) => p.tipo === "base");
  const adendas = presupuestos.filter((p) => p.tipo === "adenda");
  // Solo una orden de cambio abierta a la vez (borrador o en autorización).
  const ocAbierta = adendas.find((a) => a.estatus === "borrador" || a.estatus === "solicitada");
  // Lo que falta por resolver va primero; lo ya resuelto queda como historial, de la
  // más reciente a la más antigua.
  const ocsPorAtender = [
    ...adendas.filter((a) => a.estatus === "solicitada"),
    ...adendas.filter((a) => a.estatus === "borrador"),
  ];
  const ocsHistorial = adendas
    .filter((a) => a.estatus === "autorizado" || a.estatus === "rechazada")
    .sort((a, b) => b.numero - a.numero);
  const baseAutorizada = base?.estatus === "autorizado";

  // Los totales salen de las versiones reconstruidas renglón por renglón, la misma
  // fuente que la tabla, para que resumen y tabla siempre coincidan.
  const fetchVersiones = useServerFn(getVersionesPresupuestoBase);
  const versionesQ = useQuery({
    queryKey: ["presupuesto-base-versiones", obraId],
    queryFn: () => fetchVersiones({ data: { obraId } }),
    enabled: baseAutorizada,
  });
  const versiones = versionesQ.data?.versiones ?? [];
  const versionOriginal = versiones[0];
  const versionVigente = versiones[versiones.length - 1];
  const ocsAutorizadas = adendas.filter((a) => a.estatus === "autorizado").length;

  const totalBase = !baseAutorizada
    ? 0
    : (versionOriginal?.montoTotal ?? Number(base.monto_total));
  const totalVigente = !baseAutorizada
    ? 0
    : (versionVigente?.montoTotal ??
      totalBase +
        adendas
          .filter((a) => a.estatus === "autorizado")
          .reduce((s, a) => s + Number(a.monto_total), 0));
  const totalAdendas = totalVigente - totalBase;

  const puedeCrearBase = can("presupuestos.crear_base");
  const puedeCrearOC = can("presupuestos.crear_oc");
  const perms = {
    crearBase: puedeCrearBase,
    crearOC: puedeCrearOC,
    autorizarBase: can("presupuestos.autorizar_base"),
    autorizarOC: can("presupuestos.autorizar_oc"),
    enviarBase: puedeCrearBase,
    enviarOC: puedeCrearOC,
    eliminarBase: can("presupuestos.eliminar_base"),
    eliminarOC: can("presupuestos.eliminar_oc"),
    userId,
    esDirector: rolesEfectivos.includes("director"),
  };

  const refresh = () => qc.invalidateQueries({ queryKey: ["presupuestos", obraId] });

  const propsOrden = (a: Presupuesto) => ({
    p: a,
    perms,
    onView: () => setViewing(a.id),
    onEdit: () => setEditing({ id: a.id, tipo: "adenda" }),
    onDelete: () => setToDelete(a),
    onSolicitar: () => solicitarM.mutate({ data: { id: a.id } }),
    onAutorizar: () => autorizarM.mutate({ data: { id: a.id } }),
    onRechazar: () => setRechazando(a),
    onReabrir: () => reabrirM.mutate({ data: { id: a.id } }),
    busy: solicitarM.isPending || autorizarM.isPending || reabrirM.isPending,
  });

  return (
    <div className="space-y-6">
      <header className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Presupuesto</h1>

        </div>
        <div className="flex gap-2 flex-wrap">
          {puedeCrearBase && !base && (
            <Button
              disabled={crearBaseM.isPending}
              onClick={() =>
                crearBaseM.mutate({ data: { obraId, tipo: "base", nombre: "Presupuesto base" } })
              }
            >
              <Plus className="size-4 mr-1" />
              {crearBaseM.isPending ? "Creando…" : "Crear presupuesto base"}
            </Button>
          )}
          {puedeCrearOC && base?.estatus === "autorizado" && (
            <Button
              ref={crearOrdenRef}
              variant="outline"
              disabled={Boolean(ocAbierta)}
              title={ocAbierta ? `Termina la orden de cambio ${ocAbierta.numero} antes de crear otra` : undefined}
              onClick={() => setCreating("adenda")}
            >
              <Plus className="size-4 mr-1" /> Nueva orden de cambio
            </Button>
          )}
        </div>
      </header>

      <Tabs value={tab} onValueChange={setTab}>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <TabsList>
            <TabsTrigger value="base">Base</TabsTrigger>
            <TabsTrigger value="adendas">Órdenes de cambio ({adendas.length})</TabsTrigger>
          </TabsList>
          <dl className="flex flex-wrap gap-x-6 gap-y-2 sm:text-right">
            <div>
              <dt className="text-xs text-muted-foreground">Base original</dt>
              <dd className="text-sm font-semibold tabular-nums">{formatCurrency(totalBase)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">
                Σ Órdenes de cambio · {ocsAutorizadas} autorizadas de {adendas.length}
              </dt>
              <dd
                className={`text-sm font-semibold tabular-nums ${totalAdendas < 0 ? "text-destructive" : ""}`}
              >
                {formatCurrency(totalAdendas)}
              </dd>
            </div>
            <div className="sm:border-l sm:pl-6">
              <dt className="text-xs text-muted-foreground">
                Presupuesto base vigente
                {baseAutorizada && ` · Versión ${versionVigente?.version ?? ocsAutorizadas}`}
              </dt>
              <dd className="text-base font-semibold leading-5 tabular-nums">
                {formatCurrency(totalVigente)}
              </dd>
            </div>
          </dl>
        </div>

        <TabsContent value="base" className="mt-4">
          {listQ.isLoading ? (
            <p className="text-sm text-muted-foreground">Cargando…</p>
          ) : !base ? (
            <Card className="border-dashed p-8 text-center text-sm text-muted-foreground">
              Aún no hay presupuesto base. {puedeCrearBase && "Crea uno para empezar."}
            </Card>
          ) : base.estatus === "autorizado" ? (
            <PresupuestoBaseVigente obraId={obraId} onVerOriginal={() => setViewing(base.id)} />
          ) : (
            <PresupuestoCard
              p={base}
              perms={perms}

              onView={() => setViewing(base.id)}
              onEdit={() => setEditing({ id: base.id, tipo: "base" })}
              onDelete={() => setToDelete(base)}
              onSolicitar={() => solicitarM.mutate({ data: { id: base.id } })}
              onAutorizar={() => autorizarM.mutate({ data: { id: base.id } })}
              onRechazar={() => setRechazando(base)}
              onReabrir={() => reabrirM.mutate({ data: { id: base.id } })}
              busy={solicitarM.isPending || autorizarM.isPending || reabrirM.isPending}
            />
          )}
        </TabsContent>

        <TabsContent value="adendas" className="mt-4 space-y-6">
          {adendas.length === 0 ? (
            <Card className="border-dashed p-8 text-center text-sm text-muted-foreground">
              Sin órdenes de cambio registradas.
            </Card>
          ) : (
            <>
              {ocsPorAtender.length > 0 && (
                <section className="space-y-2">
                  <h2 className="text-sm font-medium">Por atender</h2>
                  {ocsPorAtender.map((a) => (
                    <PresupuestoCard key={a.id} {...propsOrden(a)} />
                  ))}
                </section>
              )}
              {ocsHistorial.length > 0 && (
                <section className="space-y-2">
                  <h2 className="text-sm font-medium text-muted-foreground">
                    Historial ({ocsHistorial.length})
                  </h2>
                  <Card className="divide-y divide-border">
                    {ocsHistorial.map((a) => (
                      <PresupuestoCard key={a.id} {...propsOrden(a)} compacta />
                    ))}
                  </Card>
                </section>
              )}
            </>
          )}
        </TabsContent>
      </Tabs>

      {creating === "adenda" && (
        <CrearPresupuestoDialog
          obraId={obraId}
          tipo="adenda"
          numeroSugerido={Math.max(0, ...adendas.map((a) => a.numero)) + 1}
          onClose={() => setCreating(null)}
          onReturnFocus={() => crearOrdenRef.current?.focus()}
          onCreated={(id) => {
            setCreating(null);
            refresh();
            setEditing({ id, tipo: "adenda" });
          }}
        />
      )}

      {editing && editing.tipo === "base" && (
        <CapturaPresupuestoSheet
          presupuestoId={editing.id}
          onClose={() => setEditing(null)}
          onSaved={() => {
            refresh();
            setEditing(null);
          }}
        />
      )}

      {editing && editing.tipo === "adenda" && (
        <CapturaOrdenCambioSheet
          obraId={obraId}
          presupuestoId={editing.id}
          onClose={() => setEditing(null)}
          onSaved={() => {
            refresh();
            qc.invalidateQueries({ queryKey: ["presupuesto-vigente", obraId] });
            setEditing(null);
          }}
        />
      )}

      {viewing && <VerPresupuestoSheet presupuestoId={viewing} onClose={() => setViewing(null)} />}

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar presupuesto?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará "{toDelete?.nombre}" y todos sus renglones. Esta acción no se puede
              deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => toDelete && removeM.mutate({ data: { id: toDelete.id } })}
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {rechazando && (
        <RechazarOCDialog
          presupuesto={rechazando}
          obraId={obraId}
          onClose={() => setRechazando(null)}
        />
      )}
    </div>
  );
}

type PresupuestoPerms = {
  crearBase: boolean;
  crearOC: boolean;
  autorizarBase: boolean;
  autorizarOC: boolean;
  enviarBase: boolean;
  enviarOC: boolean;
  eliminarBase: boolean;
  eliminarOC: boolean;
  userId: string | null;
  esDirector: boolean;
};

function PresupuestoCard({
  p,
  perms,
  onView,
  onEdit,
  onDelete,
  onSolicitar,
  onAutorizar,
  onRechazar,
  onReabrir,
  busy,
  compacta = false,
}: {
  p: Presupuesto;
  perms: PresupuestoPerms;
  onView: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onSolicitar: () => void;
  onAutorizar: () => void;
  onRechazar: () => void;
  onReabrir: () => void;
  busy: boolean;
  /** Una sola línea, para el historial de órdenes ya resueltas. */
  compacta?: boolean;
}) {
  const esOC = p.tipo === "adenda";
  const label = p.tipo === "base" ? "Presupuesto base" : `Orden de cambio ${p.numero}`;

  // Permisos derivados por estado
  // Las OC se pueden seguir editando mientras esperan autorización.
  const puedeEditar = esOC
    ? (p.estatus === "borrador" || p.estatus === "solicitada") && perms.crearOC
    : p.estatus === "borrador" && perms.crearBase;
  const puedeEliminar =
    (p.estatus === "borrador" || p.estatus === "rechazada") &&
    (esOC ? perms.eliminarOC : perms.eliminarBase);
  const puedeSolicitar = p.estatus === "borrador" && (esOC ? perms.enviarOC : perms.enviarBase);
  // No se puede autorizar un presupuesto que uno mismo solicitó (regla de negocio)
  const solicitadaPorMi = !!perms.userId && p.enviado_por === perms.userId;
  const puedeAutorizar =
    p.estatus === "solicitada" &&
    (esOC ? perms.autorizarOC : perms.autorizarBase) &&
    (!solicitadaPorMi || perms.esDirector);
  const puedeRechazar =
    p.estatus === "solicitada" && (esOC ? perms.autorizarOC : perms.autorizarBase);
  const puedeReabrir = p.estatus === "rechazada" && (esOC ? perms.crearOC : perms.crearBase);

  const sello = (
    <Badge variant={estatusVariant(p.estatus)} className={estatusSello(p.estatus)}>
      {estatusLabel(p.estatus)}
    </Badge>
  );
  // El nombre suele repetir "Orden de cambio N"; solo se muestra si dice algo más.
  const nombre = p.nombre.trim() === label ? null : p.nombre;
  const fecha =
    p.estatus === "autorizado" && p.autorizado_at
      ? `Autorizada: ${new Date(p.autorizado_at).toLocaleDateString("es-MX")}`
      : p.estatus === "solicitada" && p.enviado_at
        ? `Solicitada: ${new Date(p.enviado_at).toLocaleDateString("es-MX")}`
        : p.estatus === "rechazada" && p.rechazado_at
          ? `Rechazada: ${new Date(p.rechazado_at).toLocaleDateString("es-MX")}`
          : null;
  const monto = `${esOC ? "Δ " : ""}${formatCurrency(p.monto_total)}`;
  const montoClase = esOC && Number(p.monto_total) < 0 ? "text-destructive" : "";
  const detalle = (
    <>
      {p.descripcion && <p className="text-xs text-muted-foreground mt-1">{p.descripcion}</p>}
      {p.estatus === "rechazada" && p.rechazo_motivo && (
        <p className="text-xs text-destructive mt-1">
          <span className="font-medium">Motivo del rechazo:</span> {p.rechazo_motivo}
        </p>
      )}
    </>
  );
  const acciones = (
    <>
      <Button size="sm" variant="outline" onClick={onView}>
        <FileText className="size-4 mr-1" /> Ver
      </Button>
      {puedeEditar && (
        <Button size="sm" onClick={onEdit}>
          Editar
        </Button>
      )}
      {puedeSolicitar && (
        <Button size="sm" variant="secondary" onClick={onSolicitar} disabled={busy}>
          <Send className="size-4 mr-1" /> Solicitar autorización
        </Button>
      )}
      {puedeAutorizar && (
        <Button size="sm" onClick={onAutorizar} disabled={busy}>
          <Check className="size-4 mr-1" /> Autorizar
        </Button>
      )}
      {puedeRechazar && (
        <Button size="sm" variant="destructive" onClick={onRechazar} disabled={busy}>
          <X className="size-4 mr-1" /> Rechazar
        </Button>
      )}
      {puedeReabrir && (
        <Button size="sm" variant="outline" onClick={onReabrir} disabled={busy}>
          <RotateCcw className="size-4 mr-1" /> Volver a borrador
        </Button>
      )}
      {puedeEliminar && (
        <Button size="sm" variant="ghost" onClick={onDelete} aria-label={`Eliminar ${p.nombre}`}>
          <Trash2 className="size-4" />
        </Button>
      )}
    </>
  );

  if (compacta) {
    return (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2">
        <div className="min-w-0 flex-1 basis-60">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            <p className="font-medium">{label}</p>
            {sello}
            {nombre && <span className="text-muted-foreground">{nombre}</span>}
          </div>
          {detalle}
        </div>
        {fecha && <p className="text-xs text-muted-foreground">{fecha}</p>}
        <p className={`min-w-32 text-sm font-semibold tabular-nums sm:text-right ${montoClase}`}>
          {monto}
        </p>
        <div className="flex flex-wrap gap-2">{acciones}</div>
      </div>
    );
  }

  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-medium">{label}</p>
            {sello}
          </div>
          {nombre && <p className="text-sm text-muted-foreground mt-1">{nombre}</p>}
          {detalle}
        </div>
        <div className="sm:text-right">
          <p className={`text-lg font-semibold tabular-nums ${montoClase}`}>{monto}</p>
          {fecha && <p className="text-xs text-muted-foreground mt-1">{fecha}</p>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2 mt-4">{acciones}</div>
    </Card>
  );
}

function CrearPresupuestoDialog({
  obraId,
  tipo,
  numeroSugerido,
  onClose,
  onReturnFocus,
  onCreated,
}: {
  obraId: string;
  tipo: "base" | "adenda";
  numeroSugerido: number;
  onClose: () => void;
  onReturnFocus: () => void;
  onCreated: (id: string) => void;
}) {
  const fieldId = useId();
  const [nombre, setNombre] = useState(
    tipo === "base" ? "Presupuesto base" : `Orden de cambio ${numeroSugerido}`,
  );
  const [descripcion, setDescripcion] = useState("");
  const crear = useServerFn(crearPresupuesto);
  const m = useMutation({
    mutationFn: crear,
    onSuccess: (res) => {
      toast.success("Presupuesto creado");
      onCreated(res.id);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="!h-auto !max-h-[calc(100dvh-2rem)] !max-w-lg" onCloseAutoFocus={(event) => { event.preventDefault(); onReturnFocus(); }}>
        <DialogHeader>
          <DialogTitle>
            {tipo === "base" ? "Crear presupuesto base" : "Nueva orden de cambio"}
          </DialogTitle>
          <DialogDescription>
            Se creará en estado borrador. Después podrás capturar los movimientos.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label htmlFor={`${fieldId}-nombre`}>Nombre</Label>
            <Input id={`${fieldId}-nombre`} value={nombre} onChange={(e) => setNombre(e.target.value)} />
          </div>
          <div>
            <Label htmlFor={`${fieldId}-descripcion`}>Descripción (opcional)</Label>
            <Textarea
              id={`${fieldId}-descripcion`}
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder={tipo === "adenda" ? "Motivo de la orden de cambio…" : ""}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            disabled={m.isPending || !nombre.trim()}
            onClick={() =>
              m.mutate({
                data: {
                  obraId,
                  tipo,
                  nombre: nombre.trim(),
                  descripcion: descripcion.trim() || undefined,
                },
              })
            }
          >
            {m.isPending ? "Creando…" : "Crear"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RechazarOCDialog({
  presupuesto,
  obraId,
  onClose,
}: {
  presupuesto: Presupuesto;
  obraId: string;
  onClose: () => void;
}) {
  const fieldId = useId();
  const [motivo, setMotivo] = useState("");
  const qc = useQueryClient();
  const rechazar = useServerFn(rechazarPresupuesto);
  const m = useMutation({
    mutationFn: rechazar,
    onSuccess: () => {
      toast.success("OC rechazada");
      qc.invalidateQueries({ queryKey: ["presupuestos", obraId] });
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="!h-auto !max-w-lg">
        <DialogHeader>
          <DialogTitle>Rechazar orden de cambio</DialogTitle>
          <DialogDescription>
            {presupuesto.nombre}. El residente podrá volver a borrador para corregir.
          </DialogDescription>
        </DialogHeader>
        <div>
          <Label htmlFor={`${fieldId}-motivo`}>Motivo del rechazo</Label>
          <Textarea
            id={`${fieldId}-motivo`}
            aria-describedby={`${fieldId}-motivo-ayuda`}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder="Explica al residente qué debe corregir…"
            rows={4}
          />
          <p id={`${fieldId}-motivo-ayuda`} className="text-xs text-muted-foreground mt-1">Escribe al menos 3 caracteres.</p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="destructive"
            disabled={m.isPending || motivo.trim().length < 3}
            onClick={() => m.mutate({ data: { id: presupuesto.id, motivo: motivo.trim() } })}
          >
            {m.isPending ? "Rechazando…" : "Rechazar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
