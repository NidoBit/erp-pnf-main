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
  claseFilaPresupuesto,
  esClavePresupuesto,
  nivelDeClave,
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
import { Plus, Trash2, AlertCircle, Check, CheckCircle2, Circle, Pencil, RotateCcw, Search, X } from "lucide-react";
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

const formatoDecimal = new Intl.NumberFormat("es-MX", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const formatoEntero = new Intl.NumberFormat("es-MX");

function formatDecimal(value: number | null | undefined) {
  return value == null || !Number.isFinite(Number(value)) ? "" : formatoDecimal.format(Number(value));
}

function normalizarNumeroEntrada(value: string) {
  const entrada = value.replace(/[^\d.,]/g, "");
  if (/^\d{1,3}(,\d{3})+$/.test(entrada)) return entrada.replace(/,/g, "");
  return normalizarEntradaDecimal(entrada);
}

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
  // Editable en borrador y mientras está solicitada; se cierra al autorizarse o rechazarse.
  const enAutorizacion = presupuesto?.estatus === "solicitada";
  const bloqueada = presupuesto?.estatus !== "borrador" && !enAutorizacion;
  const vigente = (vigQ.data?.vigente ?? []) as VigenteNode[];
  const acumuladoEstimadoPrevio = vigQ.data?.acumuladoEstimadoPrevio ?? {};
  const clavesEstimadas = vigQ.data?.clavesEstimadas ?? {};
  const vigenteMap = useMemo(() => {
    const m = new Map<string, VigenteNode>();
    for (const n of vigente) m.set(n.clave, n);
    return m;
  }, [vigente]);
  const clavesConEstimaciones = useMemo(() => {
    const estimadas = Object.keys(clavesEstimadas).filter((clave) => clavesEstimadas[clave]);
    const claves = new Set(estimadas);
    for (const clave of estimadas) {
      let padre = vigenteMap.get(clave)?.parent_clave;
      while (padre) {
        claves.add(padre);
        padre = vigenteMap.get(padre)?.parent_clave ?? null;
      }
    }
    return claves;
  }, [clavesEstimadas, vigenteMap]);
  const [mods, setMods] = useState<ModRow[]>([]);
  const [adds, setAdds] = useState<AddRow[]>([]);
  const [dels, setDels] = useState<DelRow[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [cantidadDrafts, setCantidadDrafts] = useState<Record<string, string>>({});
  const [precioDrafts, setPrecioDrafts] = useState<Record<string, string>>({});
  const [precioTablaDrafts, setPrecioTablaDrafts] = useState<Record<string, string>>({});
  const [cantidadTablaDrafts, setCantidadTablaDrafts] = useState<Record<string, string>>({});
  // Renglones del presupuesto vigente habilitados para edición con el lápiz.
  const [clavesEnEdicion, setClavesEnEdicion] = useState<Set<string>>(() => new Set());
  const alternarEdicion = (clave: string, activar: boolean) =>
    setClavesEnEdicion((actual) => {
      const siguiente = new Set(actual);
      if (activar) siguiente.add(clave);
      else siguiente.delete(clave);
      return siguiente;
    });
  const [eliminacionPendiente, setEliminacionPendiente] = useState<{
    clave: string;
    cantidadDescendientes: number;
  } | null>(null);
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

  const solicitarEliminacion = (n: VigenteNode) => {
    const descendientes = vigente.filter((r) => r.clave.startsWith(`${n.clave}.`));
    setEliminacionPendiente({ clave: n.clave, cantidadDescendientes: descendientes.length });
  };

  const actualizarValorDirecto = (
    n: VigenteNode,
    campo: "precio_unitario" | "cantidad",
    texto: string,
  ) => {
    const existente = mods.find((r) => r.clave === n.clave);
    const actual = existente ?? {
      _id: nextId(),
      clave: n.clave,
      cantidad: n.cantidad,
      precio_unitario: n.precio_unitario,
    };
    const normalizado = normalizarNumeroEntrada(texto);
    const valor = normalizado === "" ? null : Number(normalizado);
    const numerico = valor == null || Number.isFinite(valor) ? valor : null;
    const actualizado: ModRow = campo === "precio_unitario"
      ? { ...actual, precio_unitario: numerico }
      : { ...actual, cantidad: numerico };

    setMods((rs) =>
      rs.some((r) => r.clave === n.clave)
        ? rs.map((r) => r.clave === n.clave ? actualizado : r)
        : [...rs, actualizado],
    );
  };

  // Detalle de lo que se va a borrar, con los valores actuales (incluye cambios de esta OC).
  const detalleEliminacion = useMemo(() => {
    if (!eliminacionPendiente) return null;
    const raiz = eliminacionPendiente.clave;
    const afectados = vigente
      .filter((r) => r.clave === raiz || r.clave.startsWith(`${raiz}.`))
      .map((r) => {
        const mod = mods.find((m) => m.clave === r.clave);
        const cantidad = mod ? mod.cantidad : r.cantidad;
        const pu = mod ? mod.precio_unitario : r.precio_unitario;
        const importe = r.es_grupo
          ? null
          : mod
            ? Number(cantidad ?? 0) * Number(pu ?? 0)
            : Number(r.importe ?? 0);
        return { clave: r.clave, concepto: r.concepto, unidad: r.unidad, es_grupo: r.es_grupo, cantidad, pu, importe, modificado: Boolean(mod) };
      });
    const adicionesDescartadas = adds.filter((a) => a.clave.trim().startsWith(`${raiz}.`));
    const total = afectados.reduce((suma, r) => suma + (r.importe ?? 0), 0);
    return { raiz, afectados, adicionesDescartadas, total };
  }, [eliminacionPendiente, vigente, mods, adds]);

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
        className="flex !h-max w-[calc(100%-2rem)] max-w-6xl max-h-[calc(100dvh-2rem)] flex-col content-start gap-4 overflow-y-auto sm:p-6"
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

        <AlertDialog open={Boolean(detalleEliminacion)} onOpenChange={(abierto) => !abierto && setEliminacionPendiente(null)}>
          <AlertDialogContent className="max-w-3xl">
            <AlertDialogHeader>
              <AlertDialogTitle>¿Eliminar {detalleEliminacion?.afectados.length === 1 ? "el concepto" : "la partida"} {detalleEliminacion?.raiz}?</AlertDialogTitle>
              <AlertDialogDescription>
                Esto es lo que se eliminará en esta orden de cambio. Podrás restaurarlo antes de guardar.
              </AlertDialogDescription>
            </AlertDialogHeader>
            {detalleEliminacion && (
              <div className="max-h-[50vh] overflow-auto rounded-md border border-red-200 dark:border-red-900">
                <table className="w-full table-fixed text-xs">
                  <colgroup>
                    <col className="w-24" />
                    <col />
                    <col className="w-14" />
                    <col className="w-20" />
                    <col className="w-24" />
                    <col className="w-28" />
                  </colgroup>
                  <thead className="sticky top-0 bg-red-50 text-[11px] uppercase tracking-wider text-red-900 dark:bg-red-950 dark:text-red-200">
                    <tr>
                      <th className="px-2 py-1.5 text-left">Clave</th>
                      <th className="px-2 py-1.5 text-left">Concepto</th>
                      <th className="px-2 py-1.5 text-left">Unidad</th>
                      <th className="px-2 py-1.5 text-right">Cantidad</th>
                      <th className="px-2 py-1.5 text-right">PU</th>
                      <th className="px-2 py-1.5 text-right">Importe</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detalleEliminacion.afectados.map((r) => (
                      <tr key={r.clave} className={`border-t border-red-100 dark:border-red-900/60 ${r.es_grupo ? "font-medium" : ""}`}>
                        <td className="px-2 py-1 tabular-nums whitespace-nowrap">{r.clave}</td>
                        <td className="px-2 py-1 truncate" title={r.concepto}>{r.concepto}</td>
                        <td className="px-2 py-1 text-muted-foreground">{r.unidad ?? "—"}</td>
                        <td className="px-2 py-1 text-right tabular-nums">{r.es_grupo ? "—" : formatDecimal(r.cantidad) || "—"}</td>
                        <td className="px-2 py-1 text-right tabular-nums">{r.es_grupo || r.pu == null ? "—" : formatMXN(Number(r.pu))}</td>
                        <td className="px-2 py-1 text-right tabular-nums">{r.importe == null ? "—" : formatMXN(r.importe)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="sticky bottom-0 bg-red-50 font-semibold text-red-900 dark:bg-red-950 dark:text-red-200">
                    <tr className="border-t border-red-200 dark:border-red-900">
                      <td colSpan={5} className="px-2 py-1.5 text-right">Importe que se elimina</td>
                      <td className="px-2 py-1.5 text-right tabular-nums">{formatMXN(-detalleEliminacion.total)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
            {detalleEliminacion && detalleEliminacion.afectados.some((r) => r.modificado) && (
              <p className="text-xs text-muted-foreground">Los cambios de cantidad o PU que hiciste en estos renglones se descartarán.</p>
            )}
            {detalleEliminacion && detalleEliminacion.adicionesDescartadas.length > 0 && (
              <p className="text-xs text-muted-foreground">
                También se quitarán {formatoEntero.format(detalleEliminacion.adicionesDescartadas.length)} concepto(s) que agregaste dentro de esta partida:{" "}
                {detalleEliminacion.adicionesDescartadas.map((a) => a.clave).join(", ")}.
              </p>
            )}
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={confirmarEliminacion}
              >
                Eliminar
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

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
                  {formatoEntero.format(calc.errores.length)} error(es)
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
                disabled={guardarM.isPending || calc.errores.length > 0 || bloqueada}
                onClick={() => handleGuardar(false)}
              >
                {guardarM.isPending ? "Guardando…" : enAutorizacion ? "Guardar cambios" : "Guardar borrador"}
              </Button>
              {!enAutorizacion && (
              <Button
                disabled={
                  guardarM.isPending ||
                  solicitarM.isPending ||
                  calc.errores.length > 0 ||
                  bloqueada ||
                  input.length === 0
                }
                onClick={() => handleGuardar(true)}
              >
                {guardarM.isPending ? "Guardando…" : "Guardar y solicitar autorización"}
              </Button>
              )}
            </div>

            <div className="space-y-4">
              <Card className="max-h-[60vh] contain-paint overflow-auto">
                <table className="w-full min-w-[900px] table-fixed text-sm">
                  <thead className="sticky top-0 z-10 bg-muted text-xs uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th className="sticky top-0 bg-muted w-32 p-2 text-center">Clave</th>
                      <th className="sticky top-0 bg-muted p-2 text-center">Concepto</th>
                      <th className="sticky top-0 bg-muted w-16 p-2 text-center">Unidad</th>
                      <th className="sticky top-0 bg-muted w-28 p-2 text-center" title="Cantidad estimada en semanas anteriores">Acum. previo</th>
                      <th className="sticky top-0 bg-muted w-24 p-2 text-center">Cantidad</th>
                      <th className="sticky top-0 bg-muted w-28 p-2 text-center">PU</th>
                      <th className="sticky top-0 bg-muted w-28 p-2 text-center">Importe</th>
                      <th className="sticky top-0 bg-muted w-32 p-2 text-center">Acciones</th>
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
                      const modificacion = mods.find((x) => x.clave === r.clave);
                      const modificado = Boolean(modificacion);
                      const eliminado = dels.some((x) => r.clave === x.clave || r.clave.startsWith(`${x.clave}.`));
                      const eliminadoPorAncestro = dels.some((x) => r.clave.startsWith(`${x.clave}.`));
                      const estimado = clavesConEstimaciones.has(r.clave);
                      const habilitado = !bloqueada && r.origen !== "eliminada";
                      const editable = habilitado && !eliminado;
                      const enEdicion = editable && !r.es_grupo && clavesEnEdicion.has(r.clave);
                      const precioActual = modificacion ? modificacion.precio_unitario : r.precio_unitario;
                      const cantidadActual = modificacion ? modificacion.cantidad : r.cantidad;
                      const importeActual = modificacion
                        ? Number(cantidadActual ?? 0) * Number(precioActual ?? 0)
                        : Number(r.importe ?? 0);
                      return (
                      <tr
                        key={r.clave}
                        className={`border-t border-border transition-colors ${
                          eliminado
                            ? "bg-red-50 text-red-900 dark:bg-red-950/40 dark:text-red-200"
                            : claseFilaPresupuesto(r.nivel, r.es_grupo)
                        } ${r.es_grupo ? "" : "hover:brightness-[0.99]"}`}
                      >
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
                          <td className="p-2 text-center tabular-nums whitespace-nowrap">
                            {r.es_grupo || Number(acumuladoEstimadoPrevio[r.clave] ?? 0) <= 0 ? (
                              <span className="text-muted-foreground">—</span>
                            ) : (
                              <span className="font-medium text-destructive">
                                {Number(acumuladoEstimadoPrevio[r.clave]).toLocaleString("es-MX", {
                                  maximumFractionDigits: 2,
                                })}
                              </span>
                            )}
                          </td>
                          <td className={`${enEdicion ? "p-1" : "p-2"} text-center tabular-nums`}>
                            {r.es_grupo ? "—" : enEdicion ? (
                              <Input
                                type="text"
                                inputMode="decimal"
                                aria-label={`Cantidad de ${r.clave}`}
                                value={cantidadTablaDrafts[r.clave] ?? formatDecimal(cantidadActual)}
                                onFocus={() => setCantidadTablaDrafts((drafts) => ({
                                  ...drafts,
                                  [r.clave]: cantidadActual != null ? String(Number(cantidadActual)) : "",
                                }))}
                                onChange={(e) => {
                                  const valor = normalizarNumeroEntrada(e.target.value);
                                  setCantidadTablaDrafts((drafts) => ({ ...drafts, [r.clave]: valor }));
                                  actualizarValorDirecto(r, "cantidad", valor);
                                }}
                                onBlur={() => setCantidadTablaDrafts((drafts) => {
                                  const { [r.clave]: _draft, ...rest } = drafts;
                                  return rest;
                                })}
                                className={`h-8 min-w-0 px-1 text-right tabular-nums ${modificado ? "text-sky-700 dark:text-sky-300" : ""}`}
                              />
                            ) : (
                              <span className={modificado ? "text-sky-700 dark:text-sky-300" : ""}>
                                {formatDecimal(cantidadActual) || "—"}
                              </span>
                            )}
                          </td>
                          <td className={`${enEdicion ? "p-1" : "p-2"} text-center tabular-nums`}>
                            {r.es_grupo ? "—" : enEdicion ? (
                              <div className="relative">
                                <span aria-hidden="true" className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
                                <Input
                                  type="text"
                                  inputMode="decimal"
                                  aria-label={`Precio unitario de ${r.clave}`}
                                  value={precioTablaDrafts[r.clave] ?? formatDecimal(precioActual)}
                                  onFocus={() => setPrecioTablaDrafts((drafts) => ({
                                    ...drafts,
                                    [r.clave]: precioActual != null ? String(Number(precioActual)) : "",
                                  }))}
                                  onChange={(e) => {
                                    const valor = normalizarNumeroEntrada(e.target.value);
                                    setPrecioTablaDrafts((drafts) => ({ ...drafts, [r.clave]: valor }));
                                    actualizarValorDirecto(r, "precio_unitario", valor);
                                  }}
                                  onBlur={() => setPrecioTablaDrafts((drafts) => {
                                    const { [r.clave]: _draft, ...rest } = drafts;
                                    return rest;
                                  })}
                                  className={`h-8 min-w-0 pl-5 pr-1 text-right tabular-nums ${modificado ? "text-sky-700 dark:text-sky-300" : ""}`}
                                />
                              </div>
                            ) : (
                              <span className={`block text-right ${modificado ? "text-sky-700 dark:text-sky-300" : ""}`}>
                                {precioActual != null ? `$${formatDecimal(precioActual)}` : "—"}
                              </span>
                            )}
                          </td>
                          <td className="p-2 text-center tabular-nums">
                            {r.es_grupo ? "—" : (
                              <span className={`block text-right ${modificado ? "text-sky-700 dark:text-sky-300" : ""}`}>
                                ${formatDecimal(importeActual)}
                              </span>
                            )}
                          </td>
                          <td className="p-1 text-center">
                            <div className="flex justify-center gap-1">
                              <Button
                                size="icon"
                                variant={enEdicion ? "secondary" : "ghost"}
                                className={`size-8 ${r.es_grupo ? "invisible" : ""}`}
                                aria-label={enEdicion ? `Terminar edición de ${r.clave}` : `Editar cantidad y PU de ${r.clave}`}
                                aria-pressed={enEdicion}
                                title={enEdicion ? "Terminar edición" : "Editar cantidad y PU"}
                                disabled={!editable || r.es_grupo}
                                onClick={() => alternarEdicion(r.clave, !enEdicion)}
                              >
                                {enEdicion ? <Check className="size-4" /> : <Pencil className="size-4" />}
                              </Button>
                              {modificado ? (
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="size-8"
                                  aria-label={`Descartar cambios de ${r.clave}`}
                                  title="Descartar cambios"
                                  disabled={!habilitado || eliminado}
                                  onClick={() => {
                                    setMods((rs) => rs.filter((x) => x.clave !== r.clave));
                                    alternarEdicion(r.clave, false);
                                  }}
                                >
                                  <RotateCcw className="size-4" />
                                </Button>
                              ) : (
                                <Button size="icon" variant="ghost" className="size-8" aria-label={`Agregar concepto en la partida de ${r.clave}`} title="Agregar concepto en esta partida" disabled={!habilitado || eliminado} onClick={() => agregarHermano(r)}>
                                  <Plus className="size-4" />
                                </Button>
                              )}
                              <Button size="icon" variant={eliminado ? "secondary" : "ghost"} className={`size-8 ${eliminado ? "text-destructive" : ""}`} aria-label={eliminado ? `Restaurar ${r.clave}` : estimado ? `No se puede eliminar ${r.clave}: ya se usó en una estimación` : `Eliminar ${r.clave}`} aria-pressed={eliminado} title={eliminadoPorAncestro ? "Restaurar desde la partida padre" : eliminado ? "Restaurar renglón" : estimado ? "No se puede eliminar: esta partida o una dependiente ya se usó en una estimación" : "Eliminar renglón y sus dependientes"} disabled={!habilitado || eliminadoPorAncestro || (!eliminado && estimado)} onClick={() => eliminado ? setDels((rs) => rs.filter((x) => x.clave !== r.clave)) : solicitarEliminacion(r)}>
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

              {adds.length > 0 && (
                    <section className="space-y-2">
                      <h3 className="text-sm font-medium text-primary-ink">Adiciones ({formatoEntero.format(adds.length)})</h3>
                {adds.length === 0 ? (
                  <Card className="border-dashed p-6 text-center text-sm text-muted-foreground">
                    Sin adiciones.
                  </Card>
                ) : (
                  <Card className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-muted text-xs uppercase tracking-wider text-muted-foreground">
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
                          const claveValida = esClavePresupuesto(claveTrim);
                          const esPadre = claveTrim !== "" && clavesPadreAdds.has(claveTrim);
                          return (
                            <tr
                              key={r._id}
                              className={`border-t border-border transition-colors ${
                                errs.length
                                  ? "bg-destructive/5"
                                  : claseFilaPresupuesto(claveValida ? nivelDeClave(claveTrim) : 3, esPadre && claveValida)
                              } ${esPadre ? "" : "hover:brightness-[0.99]"}`}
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
                                      value={cantidadDrafts[r._id] ?? formatDecimal(r.cantidad)}
                                      className="h-8 text-right"
                                      onFocus={(e) => {
                                        const value = e.currentTarget.value;
                                        setCantidadDrafts((drafts) => ({ ...drafts, [r._id]: value.replace(/,/g, "") }));
                                      }}
                                      onChange={(e) => {
                                        const cantidadTexto = normalizarNumeroEntrada(e.target.value);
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
                                        value={precioDrafts[r._id] ?? formatDecimal(r.precio_unitario)}
                                        className="h-8 pl-6"
                                        onFocus={(e) => {
                                          const value = e.currentTarget.value;
                                          setPrecioDrafts((drafts) => ({ ...drafts, [r._id]: value.replace(/,/g, "") }));
                                        }}
                                        onChange={(e) => {
                                          const normalized = normalizarNumeroEntrada(e.target.value);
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
            </div>

          </div>
        )}

      </DialogContent>
    </Dialog>
  );
}

