"use client";

import { useEffect, useMemo, useState, useRef } from "react";
import { useServerFn } from "@/lib/server-fn/client";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  getPresupuesto,
  getVigente,
  guardarRenglonesOC,
  solicitarAutorizacionPresupuesto,
} from "@/lib/api-client/presupuestos.functions";
import {
  procesarOrdenCambio,
  calcularClavesPadre,
  normalizarEntradaDecimal,
  type OCInput,
  type VigenteNode,
} from "@/lib/presupuesto-utils";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Plus, Trash2, AlertCircle, CheckCircle2, Pencil, Circle, Search, X } from "lucide-react";
import { toast } from "@/lib/toast";
import { useSacudir } from "@/components/anim/useSacudir";
import { formatMXN } from "@/lib/format";

type ModRow = {
  _id: string;
  clave: string;
  cantidad: number | null;
  precio_unitario: number | null;
};
type AddRow = {
  _id: string;
  clave: string;
  concepto: string;
  unidad: string;
  cantidad: number | null;
  precio_unitario: number | null;
};
type DelRow = { _id: string; clave: string };

let _id = 0;
const nextId = () => `o${++_id}`;

export function CapturaOrdenCambioSheet({
  obraId,
  presupuestoId,
  onClose,
  onSaved,
}: {
  obraId: string;
  presupuestoId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const fetchOne = useServerFn(getPresupuesto);
  const fetchVigente = useServerFn(getVigente);

  const presQ = useQuery({
    queryKey: ["presupuesto", presupuestoId],
    queryFn: () => fetchOne({ data: { id: presupuestoId } }),
  });
  const vigQ = useQuery({
    queryKey: ["presupuesto-vigente", obraId, "acumulado-estimado"],
    queryFn: () => fetchVigente({ data: { obraId, incluirAcumuladoEstimado: true } }),
  });

  const presupuesto = presQ.data?.presupuesto;
  const yaAutorizado = presupuesto?.estatus !== "borrador";
  const vigente = (vigQ.data?.vigente ?? []) as VigenteNode[];
  const acumuladoEstimadoPrevio = vigQ.data?.acumuladoEstimadoPrevio ?? {};
  const vigenteMap = useMemo(() => {
    const m = new Map<string, VigenteNode>();
    for (const n of vigente) m.set(n.clave, n);
    return m;
  }, [vigente]);
  const [mods, setMods] = useState<ModRow[]>([]);
  const [adds, setAdds] = useState<AddRow[]>([]);
  const [dels, setDels] = useState<DelRow[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [cantidadDrafts, setCantidadDrafts] = useState<Record<string, string>>({});
  const [precioDrafts, setPrecioDrafts] = useState<Record<string, string>>({});
  const [eliminacionPendiente, setEliminacionPendiente] = useState<{
    clave: string;
    cantidadDescendientes: number;
  } | null>(null);
  const [segundosParaEliminar, setSegundosParaEliminar] = useState(10);
  useEffect(() => {
    if (!eliminacionPendiente || segundosParaEliminar === 0) return;
    const timer = window.setTimeout(() => setSegundosParaEliminar((actual) => actual - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [eliminacionPendiente, segundosParaEliminar]);
  const [movimientosAbiertos, setMovimientosAbiertos] = useState(false);
  const vigenteFiltrado = useMemo(() => {
    const termino = busqueda.trim().toLocaleLowerCase("es-MX");
    if (!termino) return vigente;

    const porClave = new Map(vigente.map((r) => [r.clave, r]));
    const coincidencias = new Set(
      vigente
        .filter(
          (r) =>
            r.clave.toLocaleLowerCase("es-MX").includes(termino) ||
            r.concepto.toLocaleLowerCase("es-MX").includes(termino),
        )
        .map((r) => r.clave),
    );
    const visibles = new Set(coincidencias);
    for (const clave of coincidencias) {
      let padre = porClave.get(clave)?.parent_clave;
      while (padre) {
        visibles.add(padre);
        padre = porClave.get(padre)?.parent_clave ?? null;
      }
    }
    return vigente.filter((r) => {
      if (visibles.has(r.clave)) return true;
      let padre = r.parent_clave;
      while (padre) {
        if (coincidencias.has(padre)) return true;
        padre = porClave.get(padre)?.parent_clave ?? null;
      }
      return false;
    });
  }, [vigente, busqueda]);

  // Cargar renglones existentes de la OC (si la estamos editando)
  useEffect(() => {
    const renglones = presQ.data?.renglones as any[] | undefined;
    if (!renglones || renglones.length === 0) return;
    const m: ModRow[] = [];
    const a: AddRow[] = [];
    const d: DelRow[] = [];
    for (const r of renglones) {
      if (r.tipo_movimiento === "modificacion") {
        m.push({
          _id: nextId(),
          clave: r.clave,
          cantidad: r.cantidad != null ? Number(r.cantidad) : null,
          precio_unitario: r.precio_unitario != null ? Number(r.precio_unitario) : null,
        });
      } else if (r.tipo_movimiento === "adicion") {
        a.push({
          _id: nextId(),
          clave: r.clave,
          concepto: r.concepto,
          unidad: r.unidad ?? "",
          cantidad: r.cantidad != null ? Number(r.cantidad) : null,
          precio_unitario: r.precio_unitario != null ? Number(r.precio_unitario) : null,
        });
      } else if (r.tipo_movimiento === "eliminacion") {
        d.push({ _id: nextId(), clave: r.clave });
      }
    }
    const clavesEliminadas = new Set(d.map((r) => r.clave));
    setMods(m);
    setAdds(a);
    setDels(d.filter((r) => {
      let padre = vigenteMap.get(r.clave)?.parent_clave;
      while (padre) {
        if (clavesEliminadas.has(padre)) return false;
        padre = vigenteMap.get(padre)?.parent_clave ?? null;
      }
      return true;
    }));
  }, [presQ.data, vigenteMap]);

  // ====== Cálculo en vivo ======
  const input: OCInput[] = useMemo(() => {
    const out: OCInput[] = [];
    for (const r of mods) {
      out.push({
        clave: r.clave.trim(),
        tipo_movimiento: "modificacion",
        cantidad: r.cantidad,
        precio_unitario: r.precio_unitario,
      });
    }
    for (const r of adds) {
      out.push({
        clave: r.clave.trim(),
        tipo_movimiento: "adicion",
        concepto: r.concepto.trim(),
        unidad: r.unidad.trim() || null,
        cantidad: r.cantidad,
        precio_unitario: r.precio_unitario,
      });
    }
    const clavesEliminadas = new Set<string>();
    for (const r of dels) {
      const raiz = r.clave.trim();
      clavesEliminadas.add(raiz);
      for (const descendiente of vigente) {
        if (descendiente.clave.startsWith(`${raiz}.`)) clavesEliminadas.add(descendiente.clave);
      }
    }
    for (const clave of clavesEliminadas) {
      out.push({ clave, tipo_movimiento: "eliminacion" });
    }
    return out;
  }, [mods, adds, dels, vigente]);
  const movimientosTotal = input.length;

  const calc = useMemo(() => procesarOrdenCambio(vigente, input), [vigente, input]);
  const erroresPorClave = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const e of calc.errores) {
      const existing = map.get(e.clave) ?? [];
      map.set(e.clave, [...existing, ...e.errores]);
    }
    return map;
  }, [calc.errores]);
  const deltaPorClave = useMemo(() => {
    const m = new Map<string, number>();
    if (calc.errores.length === 0) {
      for (const r of calc.renglones) m.set(r.clave, r.importe_delta);
    }
    return m;
  }, [calc]);

  // Claves padre dentro de las adiciones (al combinar vigente + adiciones, una adición
  // puede convertirse en partida si otra adición la usa como prefijo).
  const clavesPadreAdds = useMemo(() => calcularClavesPadre(adds.map((r) => r.clave)), [adds]);

  // ====== Mutations ======
  const guardar = useServerFn(guardarRenglonesOC);
  const guardarM = useMutation({
    mutationFn: guardar,
    onSuccess: () => {
      toast.success("Orden de cambio guardada");
      onSaved();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const solicitar = useServerFn(solicitarAutorizacionPresupuesto);
  const solicitarM = useMutation({
    mutationFn: solicitar,
    onSuccess: () => {
      toast.success("Solicitud enviada al supervisor");
      onSaved();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // El toast dice qué falló; la sacudida dice dónde. Solo en validación local.
  const sacudirRef = useRef<HTMLDivElement>(null);
  const sacudir = useSacudir(sacudirRef);

  const handleGuardar = (solicitarDespues: boolean) => {
    if (calc.errores.length > 0) {
      sacudir();
      toast.error("Corrige los errores antes de guardar");
      return;
    }
    if (input.length === 0) {
      toast.error("Agrega al menos un movimiento");
      return;
    }
    guardarM.mutate(
      { data: { presupuestoId, renglones: input } },
      {
        onSuccess: () => {
          if (solicitarDespues) {
            solicitarM.mutate({ data: { id: presupuestoId } });
          }
        },
      },
    );
  };

  const aplicarAccion = (n: VigenteNode, accion: "modificar" | "eliminar") => {
    if (accion === "modificar") {
      setMods((rs) => [...rs.filter((r) => r.clave !== n.clave), {
        _id: nextId(),
        clave: n.clave,
        cantidad: n.cantidad,
        precio_unitario: n.precio_unitario,
      }]);
      setDels((rs) => rs.filter((r) => r.clave !== n.clave));
    } else {
      const descendientes = vigente.filter((r) => r.clave.startsWith(`${n.clave}.`));
      setSegundosParaEliminar(10);
      setEliminacionPendiente({ clave: n.clave, cantidadDescendientes: descendientes.length });
    }
  };

  const confirmarEliminacion = () => {
    if (!eliminacionPendiente) return;
    const raiz = eliminacionPendiente.clave;
    const clavesAfectadas = new Set([
      raiz,
      ...vigente.filter((r) => r.clave.startsWith(`${raiz}.`)).map((r) => r.clave),
    ]);
    setMods((rs) => rs.filter((r) => !clavesAfectadas.has(r.clave)));
    setAdds((rs) => rs.filter((r) => !r.clave.startsWith(`${raiz}.`)));
    setDels((rs) => [
      ...rs.filter((r) => !r.clave.startsWith(`${raiz}.`)),
      { _id: nextId(), clave: raiz },
    ]);
    setEliminacionPendiente(null);
  };

  const agregarHermano = (n: VigenteNode) => {
    const parent = n.parent_clave;
    const claves = [...vigente.map((r) => r.clave), ...adds.map((r) => r.clave)];
    const max = claves
      .filter((clave) => {
        const idx = clave.lastIndexOf(".");
        return (idx < 0 ? null : clave.slice(0, idx)) === parent;
      })
      .map((clave) => Number(clave.slice(clave.lastIndexOf(".") + 1)))
      .filter(Number.isFinite)
      .reduce((mayor, actual) => Math.max(mayor, actual), 0);
    const clave = parent ? `${parent}.${max + 1}` : String(max + 1);
    setAdds((rs) => [...rs, {
      _id: nextId(),
      clave,
      concepto: "",
      unidad: "",
      cantidad: null,
      precio_unitario: null,
    }]);
  };

  const loading = presQ.isLoading || vigQ.isLoading;
  const tieneBase = vigQ.data?.hasBase;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        ref={sacudirRef}
        className="flex h-max w-[calc(100%-2rem)] max-w-6xl max-h-[calc(100dvh-2rem)] flex-col content-start gap-4 overflow-y-auto sm:p-6"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 flex-wrap">
            {presupuesto?.nombre ?? "Orden de cambio"}
            {presupuesto && presupuesto.estatus !== "borrador" && (
              <Badge className="ml-2">
                {presupuesto.estatus === "autorizado"
                  ? "Autorizada"
                  : presupuesto.estatus === "solicitada"
                    ? "Solicitada"
                    : "Rechazada"}
              </Badge>
            )}
          </DialogTitle>
        </DialogHeader>

        {eliminacionPendiente && (
          <div role="status" aria-live="polite" className="rounded-lg border border-destructive/30 bg-background p-3">
            <p className="text-sm font-medium">¿Eliminar la partida {eliminacionPendiente.clave}?</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {eliminacionPendiente.cantidadDescendientes > 0
                ? `También se eliminarán ${eliminacionPendiente.cantidadDescendientes} partidas dependientes.`
                : "Esta acción se agregará a la orden de cambio."}
            </p>
            <div className="mt-3 flex justify-end gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setEliminacionPendiente(null)}>
                Cancelar
              </Button>
              <Button
                type="button"
                size="sm"
                variant="destructive"
                disabled={segundosParaEliminar > 0}
                onClick={confirmarEliminacion}
              >
                {segundosParaEliminar > 0 ? `Eliminar (${segundosParaEliminar})` : "Confirmar eliminación"}
              </Button>
            </div>
          </div>
        )}

        {loading ? (
          <p className="text-sm text-muted-foreground mt-6">Cargando…</p>
        ) : !tieneBase ? (
          <Card className="mt-6 border-dashed p-8 text-center text-sm text-muted-foreground">
            No hay presupuesto base autorizado todavía.
          </Card>
        ) : (
          <div className="mt-0 space-y-4">
            {/* Resumen */}
            <div className="flex items-center justify-end gap-2 flex-wrap">
              <span className="text-sm font-medium">Presupuesto vigente</span>
              <div className="relative min-w-[180px] flex-1">
                <Search aria-hidden="true" className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
                <Input
                  value={busqueda}
                  onChange={(event) => setBusqueda(event.target.value)}
                  placeholder="Buscar por clave o concepto…"
                  aria-label="Buscar renglones por clave o concepto"
                  className="h-9 pl-9 pr-9"
                />
                {busqueda && (
                  <button
                    type="button"
                    aria-label="Limpiar búsqueda"
                    onClick={() => setBusqueda("")}
                    className="absolute right-2 top-1.5 grid size-6 place-items-center rounded text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  >
                    <X className="size-4" />
                  </button>
                )}
              </div>
              {calc.errores.length > 0 ? (
                <Badge variant="destructive" className="gap-1">
                  <AlertCircle className="size-3" />
                  {calc.errores.length} error(es)
                </Badge>
              ) : (
                <Badge
                  variant="secondary"
                  className={`gap-1 ${
                    calc.montoDelta < 0 ? "text-destructive" : "text-foreground"
                  }`}
                >
                  <CheckCircle2 className="size-3" />Δ {formatMXN(calc.montoDelta)}
                </Badge>
              )}
              <Button
                disabled={guardarM.isPending || calc.errores.length > 0 || yaAutorizado}
                onClick={() => handleGuardar(false)}
              >
                {guardarM.isPending ? "Guardando…" : "Guardar borrador"}
              </Button>
              <Button
                disabled={
                  guardarM.isPending ||
                  solicitarM.isPending ||
                  calc.errores.length > 0 ||
                  yaAutorizado ||
                  input.length === 0
                }
                onClick={() => handleGuardar(true)}
              >
                {guardarM.isPending ? "Guardando…" : "Guardar y solicitar autorización"}
              </Button>
            </div>

            <div className="space-y-4">
              <Card className="max-h-[60vh] contain-paint overflow-auto">
                <table className="w-full min-w-[900px] table-fixed text-sm">
                  <thead className="sticky top-0 z-10 bg-muted text-xs uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th className="w-32 p-2 text-center">Clave</th>
                      <th className="p-2 text-center">Concepto</th>
                      <th className="w-16 p-2 text-center">Unidad</th>
                      <th className="w-20 p-2 text-center">Cantidad</th>
                      <th className="w-28 p-2 text-center" title="Cantidad estimada en semanas anteriores">Acum. previo</th>
                      <th className="w-24 p-2 text-center">PU</th>
                      <th className="w-28 p-2 text-center">Importe</th>
                      <th className="w-28 p-2 text-center">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {vigenteFiltrado.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="p-6 text-center text-sm text-muted-foreground">
                          No hay renglones que coincidan con la búsqueda.
                        </td>
                      </tr>
                    ) : vigenteFiltrado.map((r) => {
                      const modificado = mods.some((x) => x.clave === r.clave);
                      const eliminado = dels.some((x) => r.clave === x.clave || r.clave.startsWith(`${x.clave}.`));
                      const eliminadoPorAncestro = dels.some((x) => r.clave.startsWith(`${x.clave}.`));
                      const habilitado = !yaAutorizado && r.origen !== "eliminada";
                      return (
                        <tr key={r.clave} className={`border-t border-border ${r.es_grupo ? "bg-muted/30 font-medium" : "hover:bg-muted/20"}`}>
                          <td className="p-2 text-center tabular-nums whitespace-nowrap">
                            <span className="flex items-center justify-center gap-2">
                              {(modificado || eliminado) && (
                                <>
                                  <Circle aria-hidden="true" className={`size-2.5 fill-current ${eliminado ? "text-destructive" : "text-sky-700 dark:text-sky-300"}`} />
                                  <span className="sr-only">{eliminado ? "Eliminado" : "Modificado"}</span>
                                </>
                              )}
                              {r.clave}
                            </span>
                          </td>
                          <td className="p-2 max-w-0">
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <div className="truncate whitespace-nowrap overflow-hidden text-ellipsis cursor-default">
                                  {r.concepto}
                                </div>
                              </TooltipTrigger>
                              <TooltipContent
                                side="top"
                                align="start"
                                className="max-w-md whitespace-normal"
                              >
                                {r.concepto}
                              </TooltipContent>
                            </Tooltip>
                          </td>
                          <td className="p-2 text-center text-muted-foreground">{r.unidad ?? "—"}</td>
                          <td className="p-2 text-center tabular-nums">
                            {r.es_grupo ? "—" : r.cantidad != null ? Number(r.cantidad).toFixed(2) : "—"}
                          </td>
                          <td className="p-2 text-center tabular-nums text-muted-foreground whitespace-nowrap">
                            {r.es_grupo
                              ? "—"
                              : Number(acumuladoEstimadoPrevio[r.clave] ?? 0) > 0
                                ? Number(acumuladoEstimadoPrevio[r.clave]).toLocaleString("es-MX", {
                                    maximumFractionDigits: 2,
                                  })
                                : "—"}
                          </td>
                          <td className="p-2 text-center tabular-nums">{r.precio_unitario != null ? formatMXN(Number(r.precio_unitario)) : "—"}</td>
                          <td className="p-2 text-center tabular-nums">{formatMXN(Number(r.importe ?? 0))}</td>
                          <td className="p-1 text-center">
                            <div className="flex justify-center gap-1">
                              <Button size="icon" variant={modificado ? "secondary" : "ghost"} className={`size-8 ${modificado ? "text-sky-700 dark:text-sky-300" : ""}`} aria-label={`${modificado ? "Quitar modificación de" : "Modificar"} ${r.clave}`} aria-pressed={modificado} title={modificado ? "Quitar modificación" : "Modificar renglón"} disabled={!habilitado || r.es_grupo || eliminado} onClick={() => modificado ? setMods((rs) => rs.filter((x) => x.clave !== r.clave)) : aplicarAccion(r, "modificar")}>
                                <Pencil className="size-4" />
                              </Button>
                              <Button size="icon" variant="ghost" className="size-8" aria-label={`Agregar concepto en la partida de ${r.clave}`} title="Agregar concepto en esta partida" disabled={!habilitado || modificado || eliminado} onClick={() => agregarHermano(r)}>
                                <Plus className="size-4" />
                              </Button>
                              <Button size="icon" variant={eliminado ? "secondary" : "ghost"} className={`size-8 ${eliminado ? "text-destructive" : ""}`} aria-label={`${eliminado ? "Restaurar" : "Eliminar"} ${r.clave}`} aria-pressed={eliminado} title={eliminadoPorAncestro ? "Restaurar desde la partida padre" : eliminado ? "Restaurar renglón" : "Eliminar renglón y sus dependientes"} disabled={!habilitado || eliminadoPorAncestro} onClick={() => eliminado ? setDels((rs) => rs.filter((x) => x.clave !== r.clave)) : aplicarAccion(r, "eliminar")}>
                                <Trash2 className="size-4" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </Card>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="Leyenda de acciones">
                <span className="inline-flex items-center gap-1.5"><Circle aria-hidden="true" className="size-2.5 fill-current text-sky-700 dark:text-sky-300" /> Modificado</span>
                <span className="inline-flex items-center gap-1.5"><Circle aria-hidden="true" className="size-2.5 fill-current text-emerald-700 dark:text-emerald-300" /> Agregado</span>
                <span className="inline-flex items-center gap-1.5"><Circle aria-hidden="true" className="size-2.5 fill-current text-destructive" /> Eliminado</span>
              </div>

              <details
                className="rounded-md border"
                open={movimientosAbiertos}
                onToggle={(event) => setMovimientosAbiertos(event.currentTarget.open)}
              >
                <summary className="cursor-pointer px-3 py-2 text-sm font-medium">
                  Movimientos capturados ({movimientosTotal}) · revisa cantidades, precios y claves
                </summary>
                <div className="space-y-5 border-t p-3">
                  {mods.length > 0 && (
                    <section className="space-y-2">
                      <h3 className="text-sm font-medium">Modificaciones ({mods.length})</h3>
                {mods.length === 0 ? (
                  <Card className="border-dashed p-6 text-center text-sm text-muted-foreground">
                    Sin modificaciones.
                  </Card>
                ) : (
                  <Card className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
                        <tr>
                          <th className="text-left p-2 w-24">Clave</th>
                          <th className="text-left p-2">Concepto</th>
                          <th className="text-right p-2 w-24">Cant. actual</th>
                          <th className="text-right p-2 w-24">PU actual</th>
                          <th className="text-right p-2 w-24">Cant. nueva</th>
                          <th className="text-right p-2 w-24">PU nuevo</th>
                          <th className="text-right p-2 w-28">Δ Importe</th>
                          <th className="w-10"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {mods.map((r) => {
                          const orig = vigenteMap.get(r.clave);
                          const errs = erroresPorClave.get(r.clave) ?? [];
                          const delta = deltaPorClave.get(r.clave) ?? 0;
                          return (
                            <tr
                              key={r._id}
                              className={`border-t border-border ${
                                errs.length ? "bg-destructive/5" : ""
                              }`}
                            >
                              <td className="p-2 tabular-nums">{r.clave}</td>
                              <td className="p-2">
                                {orig?.concepto ?? "—"}
                                {errs.length > 0 && (
                                  <p className="text-xs text-destructive mt-1">
                                    {errs.join(" · ")}
                                  </p>
                                )}
                              </td>
                              <td className="p-2 text-right tabular-nums text-muted-foreground">
                                {orig?.cantidad ?? "—"}
                              </td>
                              <td className="p-2 text-right tabular-nums text-muted-foreground">
                                {orig?.precio_unitario != null
                                  ? formatMXN(Number(orig.precio_unitario))
                                  : "—"}
                              </td>
                              <td className="p-1">
                                <Input
                                  type="text"
                                  inputMode="decimal"
                                  value={cantidadDrafts[r._id] ?? (r.cantidad != null ? r.cantidad.toFixed(2) : "")}
                                  onFocus={(e) => {
                                    const value = e.currentTarget.value;
                                    setCantidadDrafts((drafts) => ({ ...drafts, [r._id]: value }));
                                  }}
                                  onChange={(e) => {
                                    const cantidadTexto = normalizarEntradaDecimal(e.target.value);
                                    const cantidad = cantidadTexto === "" ? null : Number(cantidadTexto);
                                    setCantidadDrafts((drafts) => ({ ...drafts, [r._id]: cantidadTexto }));
                                    setMods((rs) =>
                                      rs.map((x) =>
                                        x._id === r._id
                                          ? {
                                              ...x,
                                              cantidad:
                                                cantidad == null || Number.isFinite(cantidad)
                                                  ? cantidad
                                                  : null,
                                            }
                                          : x,
                                      ),
                                    );
                                  }}
                                  onBlur={() =>
                                    setCantidadDrafts((drafts) => {
                                      const { [r._id]: _draft, ...rest } = drafts;
                                      return rest;
                                    })
                                  }
                                  className="h-8 text-right"
                                />
                              </td>
                              <td className="p-1">
                                <div className="relative">
                                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                                    $
                                  </span>
                                  <Input
                                    type="text"
                                    inputMode="decimal"
                                    value={precioDrafts[r._id] ?? (r.precio_unitario != null ? r.precio_unitario.toFixed(2) : "")}
                                    onFocus={(e) => {
                                      const value = e.currentTarget.value;
                                      setPrecioDrafts((drafts) => ({ ...drafts, [r._id]: value }));
                                    }}
                                    onChange={(e) => {
                                      const normalized = normalizarEntradaDecimal(e.target.value);
                                      const precio = normalized === "" ? null : Number(normalized);
                                      setPrecioDrafts((drafts) => ({ ...drafts, [r._id]: normalized }));
                                      setMods((rs) =>
                                        rs.map((x) =>
                                          x._id === r._id
                                            ? {
                                                ...x,
                                                precio_unitario:
                                                  precio == null || Number.isFinite(precio)
                                                    ? precio
                                                    : null,
                                              }
                                            : x,
                                        ),
                                      );
                                    }}
                                    onBlur={() =>
                                      setPrecioDrafts((drafts) => {
                                        const { [r._id]: _draft, ...rest } = drafts;
                                        return rest;
                                      })
                                    }
                                    className="h-8 pl-6"
                                  />
                                </div>
                              </td>
                              <td
                                className={`p-2 text-right tabular-nums ${
                                  delta < 0
                                    ? "text-destructive"
                                    : delta > 0
                                      ? "text-foreground"
                                      : ""
                                }`}
                              >
                                {formatMXN(delta)}
                              </td>
                              <td className="p-1 text-right">
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-8 w-8"
                                  aria-label="Quitar renglón"
                                  onClick={() => setMods((rs) => rs.filter((x) => x._id !== r._id))}
                                >
                                  <Trash2 className="size-3.5" />
                                </Button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </Card>
                )}
                    </section>
                  )}

                  {adds.length > 0 && (
                    <section className="space-y-2">
                      <h3 className="text-sm font-medium">Adiciones ({adds.length})</h3>
                {adds.length === 0 ? (
                  <Card className="border-dashed p-6 text-center text-sm text-muted-foreground">
                    Sin adiciones.
                  </Card>
                ) : (
                  <Card className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
                        <tr>
                          <th className="text-center p-2 w-24">Clave</th>
                          <th className="text-center p-2">Concepto</th>
                          <th className="text-center p-2 w-20">Unidad</th>
                          <th className="text-center p-2 w-24">Cantidad</th>
                          <th className="text-center p-2 w-24">PU</th>
                          <th className="text-center p-2 w-28">Δ Importe</th>
                          <th className="w-10"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {adds.map((r) => {
                          const claveTrim = r.clave.trim();
                          const errs = erroresPorClave.get(claveTrim) ?? [];
                          const delta = deltaPorClave.get(claveTrim) ?? 0;
                          const esPadre = claveTrim !== "" && clavesPadreAdds.has(claveTrim);
                          return (
                            <tr
                              key={r._id}
                              className={`border-t border-border ${
                                errs.length
                                  ? "bg-destructive/5"
                                  : esPadre
                                    ? "bg-accent/40 font-medium"
                                    : ""
                              }`}
                            >
                              <td className="p-1">
                                <div className="flex items-center gap-2">
                                  <Circle aria-hidden="true" className="size-2.5 shrink-0 fill-current text-emerald-700 dark:text-emerald-300" />
                                  <span className="sr-only">Agregado</span>
                                  <Input
                                  value={r.clave}
                                  placeholder="3.1"
                                  className="h-8"
                                  onChange={(e) =>
                                    setAdds((rs) =>
                                      rs.map((x) =>
                                        x._id === r._id ? { ...x, clave: e.target.value } : x,
                                      ),
                                    )
                                  }
                                  />
                                </div>
                              </td>
                              <td className="p-1">
                                <Input
                                  value={r.concepto}
                                  placeholder="Concepto"
                                  className="h-8"
                                  onChange={(e) =>
                                    setAdds((rs) =>
                                      rs.map((x) =>
                                        x._id === r._id ? { ...x, concepto: e.target.value } : x,
                                      ),
                                    )
                                  }
                                />
                                {errs.length > 0 && (
                                  <p className="text-xs text-destructive mt-1">
                                    {errs.join(" · ")}
                                  </p>
                                )}
                              </td>
                              {esPadre ? (
                                <>
                                  <td className="p-2 text-center text-muted-foreground">—</td>
                                  <td className="p-2 text-center text-muted-foreground">—</td>
                                  <td className="p-2 text-center text-muted-foreground">—</td>
                                </>
                              ) : (
                                <>
                                  <td className="p-1">
                                    <Input
                                      value={r.unidad}
                                      placeholder="m2"
                                      className="h-8"
                                      onChange={(e) =>
                                        setAdds((rs) =>
                                          rs.map((x) =>
                                            x._id === r._id ? { ...x, unidad: e.target.value } : x,
                                          ),
                                        )
                                      }
                                    />
                                  </td>
                                  <td className="p-1">
                                    <Input
                                      type="text"
                                      inputMode="decimal"
                                      value={cantidadDrafts[r._id] ?? (r.cantidad != null ? r.cantidad.toFixed(2) : "")}
                                      className="h-8 text-right"
                                      onFocus={(e) => {
                                        const value = e.currentTarget.value;
                                        setCantidadDrafts((drafts) => ({ ...drafts, [r._id]: value }));
                                      }}
                                      onChange={(e) => {
                                        const cantidadTexto = normalizarEntradaDecimal(e.target.value);
                                        const cantidad = cantidadTexto === "" ? null : Number(cantidadTexto);
                                        setCantidadDrafts((drafts) => ({ ...drafts, [r._id]: cantidadTexto }));
                                        setAdds((rs) =>
                                          rs.map((x) =>
                                            x._id === r._id
                                              ? {
                                                  ...x,
                                                  cantidad:
                                                    cantidad == null || Number.isFinite(cantidad)
                                                      ? cantidad
                                                      : null,
                                                }
                                              : x,
                                          ),
                                        );
                                      }}
                                      onBlur={() =>
                                        setCantidadDrafts((drafts) => {
                                          const { [r._id]: _draft, ...rest } = drafts;
                                          return rest;
                                        })
                                      }
                                    />
                                  </td>
                                  <td className="p-1">
                                    <div className="relative">
                                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                                        $
                                      </span>
                                      <Input
                                        type="text"
                                        inputMode="decimal"
                                        value={precioDrafts[r._id] ?? (r.precio_unitario != null ? r.precio_unitario.toFixed(2) : "")}
                                        className="h-8 pl-6"
                                        onFocus={(e) => {
                                          const value = e.currentTarget.value;
                                          setPrecioDrafts((drafts) => ({ ...drafts, [r._id]: value }));
                                        }}
                                        onChange={(e) => {
                                          const normalized = normalizarEntradaDecimal(e.target.value);
                                          const precio = normalized === "" ? null : Number(normalized);
                                          setPrecioDrafts((drafts) => ({ ...drafts, [r._id]: normalized }));
                                          setAdds((rs) =>
                                            rs.map((x) =>
                                              x._id === r._id
                                                ? {
                                                    ...x,
                                                    precio_unitario:
                                                      precio == null || Number.isFinite(precio)
                                                        ? precio
                                                        : null,
                                                  }
                                                : x,
                                            ),
                                          );
                                        }}
                                        onBlur={() =>
                                          setPrecioDrafts((drafts) => {
                                            const { [r._id]: _draft, ...rest } = drafts;
                                            return rest;
                                          })
                                        }
                                      />
                                    </div>
                                  </td>
                                </>
                              )}
                              <td className="p-2 text-right tabular-nums">{formatMXN(delta)}</td>
                              <td className="p-1 text-right">
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-8 w-8"
                                  aria-label="Quitar renglón"
                                  onClick={() => setAdds((rs) => rs.filter((x) => x._id !== r._id))}
                                >
                                  <Trash2 className="size-3.5" />
                                </Button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </Card>
                )}
                    </section>
                  )}

                  {dels.length > 0 && (
                    <section className="space-y-2">
                      <h3 className="text-sm font-medium">Ramas eliminadas ({dels.length})</h3>
                {dels.length === 0 ? (
                  <Card className="border-dashed p-6 text-center text-sm text-muted-foreground">
                    Sin eliminaciones.
                  </Card>
                ) : (
                  <Card className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
                        <tr>
                          <th className="text-left p-2 w-24">Clave</th>
                          <th className="text-left p-2">Concepto</th>
                          <th className="text-right p-2 w-32">Importe a restar</th>
                          <th className="w-10"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {dels.map((r) => {
                          const orig = vigenteMap.get(r.clave);
                          const descendientes = vigente.filter((n) => n.clave.startsWith(`${r.clave}.`));
                          const delta = [...deltaPorClave]
                            .filter(([clave]) => clave === r.clave || clave.startsWith(`${r.clave}.`))
                            .reduce((total, [, importe]) => total + importe, 0);
                          const errs = erroresPorClave.get(r.clave) ?? [];
                          return (
                            <tr
                              key={r._id}
                              className={`border-t border-border ${
                                errs.length ? "bg-destructive/5" : ""
                              }`}
                            >
                              <td className="p-2 tabular-nums">{r.clave}</td>
                              <td className="p-2">
                                {orig?.concepto ?? "—"}
                                {descendientes.length > 0 && (
                                  <p className="text-xs text-muted-foreground">
                                    Incluye {descendientes.length} partidas dependientes.
                                  </p>
                                )}
                                {errs.length > 0 && (
                                  <p className="text-xs text-destructive mt-1">
                                    {errs.join(" · ")}
                                  </p>
                                )}
                              </td>
                              <td className="p-2 text-right tabular-nums text-destructive">
                                {formatMXN(delta)}
                              </td>
                              <td className="p-1 text-right">
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-8 w-8"
                                  aria-label="Quitar renglón"
                                  onClick={() => setDels((rs) => rs.filter((x) => x._id !== r._id))}
                                >
                                  <Trash2 className="size-3.5" />
                                </Button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </Card>
                )}
                    </section>
                  )}
                </div>
              </details>
            </div>

          </div>
        )}

      </DialogContent>
    </Dialog>
  );
}

