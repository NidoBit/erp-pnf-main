"use client";

import { formatMXN as mxn } from "@/lib/format";

import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@/lib/server-fn/client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/lib/toast";
import { Sparkles, Check, Send, CheckCircle2, XCircle, RotateCcw, Lock, Clock } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  guardarPaquete,
  generarOC,
  enviarOCASupervisor,
  autorizarOC,
  rechazarOC,
  reabrirOC,
  eliminarPaquete,
} from "@/lib/api-client/cotizaciones.functions";
import type { AppRole } from "@/stores/auth";
import { usePermisos } from "@/hooks/usePermisos";
import {
  factorPuestoEnObra,
  importesOrden,
  leerCargos,
  totalCargos,
  type CargoAdicional,
} from "@/lib/cotizacion-cargos";
import { RenglonesIva } from "./RenglonesIva";
import { useConfirm } from "@/hooks/useConfirm";

interface Props {
  reqItems: any[];
  solicitudes: any[];
  paquetes: any[];
  ocs: any[];
  requisicionId: string;
  roles: AppRole[];
  readOnly?: boolean;
}

type Asignacion = { proveedorId: string; cantidad: number };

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

export function ComparativaTable({
  reqItems,
  solicitudes,
  paquetes,
  ocs,
  requisicionId,
  roles,
  readOnly = false,
}: Props) {
  const confirm = useConfirm();
  const qc = useQueryClient();
  const guardarFn = useServerFn(guardarPaquete);
  const generarFn = useServerFn(generarOC);
  const enviarFn = useServerFn(enviarOCASupervisor);
  const autorizarFn = useServerFn(autorizarOC);
  const rechazarFn = useServerFn(rechazarOC);
  const reabrirFn = useServerFn(reabrirOC);
  const eliminarFn = useServerFn(eliminarPaquete);

  const { can } = usePermisos();
  const puedeGestionar = !readOnly && can("cotizaciones.gestionar");
  const puedeCrearOC = !readOnly && can("oc.crear");
  const puedeAutorizar = !readOnly && can("oc.autorizar");
  const puedeRechazar = !readOnly && can("oc.cancelar");
  const puedeRevisarOC = puedeAutorizar || puedeRechazar;
  // isAdmin controla edición de asignaciones (paquetes) → gestionar cotizaciones
  const isAdmin = puedeGestionar;
  void roles;

  const recibidas = solicitudes.filter((s) => s.estatus === "recibida");

  // Map<insumoId, Map<solicitudId, {precio, disponible, cantidad}>>
  const matrix = useMemo(() => {
    const m = new Map<
      string,
      Map<string, { precio: number; disponible: boolean; cantidad: number }>
    >();
    for (const sc of recibidas) {
      for (const it of sc.items ?? []) {
        if (!m.has(it.insumo_id)) m.set(it.insumo_id, new Map());
        m.get(it.insumo_id)!.set(sc.id, {
          precio: Number(it.precio_unitario ?? 0),
          disponible: it.disponible !== false,
          cantidad: Number(it.cantidad ?? 0),
        });
      }
    }
    return m;
  }, [recibidas]);

  // solicitudId -> proveedorId
  const provBySolicitud = useMemo(() => {
    const m = new Map<string, string>();
    for (const sc of recibidas) if (sc.proveedor?.id) m.set(sc.id, sc.proveedor.id);
    return m;
  }, [recibidas]);

  // proveedorId -> solicitudId (first match)
  const solicitudByProveedor = useMemo(() => {
    const m = new Map<string, string>();
    for (const sc of recibidas) {
      if (sc.proveedor?.id && !m.has(sc.proveedor.id)) m.set(sc.proveedor.id, sc.id);
    }
    return m;
  }, [recibidas]);

  const totales = useMemo(() => {
    const t = new Map<string, number>();
    for (const sc of recibidas) {
      let suma = 0;
      for (const it of sc.items ?? []) {
        if (it.disponible !== false) {
          suma += Number(it.cantidad) * Number(it.precio_unitario ?? 0);
        }
      }
      t.set(sc.id, suma);
    }
    return t;
  }, [recibidas]);

  const [puestoEnObra, setPuestoEnObra] = useState(false);

  // solicitudId -> cargos del proveedor y factor para ver sus precios con ellos incluidos
  const cargosPorSolicitud = useMemo(() => {
    const m = new Map<string, { cargos: CargoAdicional[]; total: number; factor: number }>();
    for (const sc of recibidas) {
      const cargos = leerCargos(sc.cargos);
      const cotizados = (sc.items ?? []).filter((it: any) => it.disponible !== false);
      m.set(sc.id, {
        cargos,
        total: totalCargos(cargos),
        factor: factorPuestoEnObra(cotizados, cargos),
      });
    }
    return m;
  }, [recibidas]);
  const hayCargos = Array.from(cargosPorSolicitud.values()).some((c) => c.total > 0);

  // Precio con el que se compara. Las órdenes siempre salen con el precio cotizado.
  const precioComparado = (scId: string, precio: number) =>
    puestoEnObra && hayCargos ? precio * (cargosPorSolicitud.get(scId)?.factor ?? 1) : precio;

  // Prioridad de OCs (mayor = más "definitiva")
  const ocRank = (estatus?: string) => {
    switch (estatus) {
      case "pagada":
        return 5;
      case "autorizada":
        return 4;
      case "pendiente_autorizacion":
        return 3;
      case "rechazada":
        return 2;
      case "borrador":
        return 1;
      default:
        return 0;
    }
  };

  // OC canónica por proveedor: la de mayor prioridad
  const ocByProveedor = useMemo(() => {
    const m = new Map<string, any>();
    for (const oc of ocs) {
      const paq = paquetes.find((p) => p.id === oc.paquete_id);
      const provId = paq?.proveedor_id ?? oc.proveedor?.id;
      if (!provId) continue;
      const cur = m.get(provId);
      if (!cur || ocRank(oc.estatus) > ocRank(cur.estatus)) m.set(provId, oc);
    }
    return m;
  }, [ocs, paquetes]);

  // Paquete canónico por proveedor:
  // 1) el del OC canónico si existe, 2) cualquier paquete sin OC enviada, 3) el más reciente
  const paqueteByProveedor = useMemo(() => {
    const m = new Map<string, any>();
    const ocPaqIds = new Set<string>();
    for (const oc of ocByProveedor.values()) if (oc?.paquete_id) ocPaqIds.add(oc.paquete_id);
    // Primero los paquetes referenciados por la OC canónica
    for (const p of paquetes) {
      if (!p.proveedor_id) continue;
      if (ocPaqIds.has(p.id)) m.set(p.proveedor_id, p);
    }
    // Luego rellenar proveedores sin OC canónica con el primer paquete disponible
    for (const p of paquetes) {
      if (!p.proveedor_id) continue;
      if (!m.has(p.proveedor_id)) m.set(p.proveedor_id, p);
    }
    return m;
  }, [paquetes, ocByProveedor]);

  // ¿La OC de este proveedor bloquea ediciones? (no es borrador ni rechazada, o está en envío optimista)
  const provBloqueado = (proveedorId: string) => {
    const oc = ocByProveedor.get(proveedorId);
    if (oc && oc.estatus !== "borrador" && oc.estatus !== "rechazada") return true;
    return optimisticPendiente.has(proveedorId);
  };

  // Estado de asignaciones: insumoId -> Asignacion[] (proveedorId = solicitudId del proveedor)
  const [asignaciones, setAsignaciones] = useState<Record<string, Asignacion[]>>({});
  const [enviandoProv, setEnviandoProv] = useState<string | null>(null);
  const [optimisticPendiente, setOptimisticPendiente] = useState<Set<string>>(new Set());

  // Merge: combina asignaciones derivadas de paquetes persistidos con las
  // ediciones en curso de proveedores que aún NO tienen paquete guardado.
  // Esto evita que al enviar la OC de un proveedor se borren las selecciones
  // en curso de los demás.
  useEffect(() => {
    const scIdsPersistidos = new Set<string>();
    for (const provId of paqueteByProveedor.keys()) {
      const scId = solicitudByProveedor.get(provId);
      if (scId) scIdsPersistidos.add(scId);
    }

    setAsignaciones((prev) => {
      const next: Record<string, Asignacion[]> = {};

      // 1) Conservar ediciones en curso de proveedores SIN paquete persistido
      for (const [insumoId, lista] of Object.entries(prev)) {
        const filtradas = lista.filter((a) => !scIdsPersistidos.has(a.proveedorId));
        if (filtradas.length > 0) next[insumoId] = filtradas;
      }

      // 2) Agregar líneas desde paquetes persistidos (fuente de verdad)
      for (const [provId, p] of paqueteByProveedor) {
        const scId = solicitudByProveedor.get(provId);
        if (!scId) continue;
        for (const it of p.items ?? []) {
          if (!next[it.insumo_id]) next[it.insumo_id] = [];
          next[it.insumo_id].push({ proveedorId: scId, cantidad: Number(it.cantidad) });
        }
      }

      // Evitar re-renders si el resultado es equivalente
      const prevKeys = Object.keys(prev);
      const nextKeys = Object.keys(next);
      if (prevKeys.length === nextKeys.length) {
        const igual = prevKeys.every((k) => {
          const a = prev[k];
          const b = next[k];
          if (!b || a.length !== b.length) return false;
          return a.every(
            (x, i) => x.proveedorId === b[i].proveedorId && x.cantidad === b[i].cantidad,
          );
        });
        if (igual) return prev;
      }
      return next;
    });
  }, [paqueteByProveedor, solicitudByProveedor]);

  // Limpiar marca optimista cuando el backend ya refleja un estatus posterior a borrador
  useEffect(() => {
    setOptimisticPendiente((prev) => {
      if (prev.size === 0) return prev;
      const next = new Set(prev);
      for (const oc of ocs) {
        const paq = paquetes.find((p) => p.id === oc.paquete_id);
        const provId = paq?.proveedor_id ?? oc.proveedor?.id;
        if (provId && oc.estatus && oc.estatus !== "borrador") next.delete(provId);
      }
      return next.size === prev.size ? prev : next;
    });
  }, [ocs, paquetes]);

  // Nota: ya no retornamos temprano cuando no hay cotizaciones recibidas — las tarjetas
  // de pedidos por proveedor pueden venir de paquetes/OCs ya guardados, aunque las
  // solicitudes originales se hayan descartado o aún no se hayan recibido.
  const sinRecibidas = recibidas.length === 0;

  const setLista = (insumoId: string, lista: Asignacion[]) => {
    setAsignaciones((s) => {
      const c = { ...s };
      if (lista.length === 0) delete c[insumoId];
      else c[insumoId] = lista;
      return c;
    });
  };
  const updateAsignacion = (insumoId: string, idx: number, patch: Partial<Asignacion>) => {
    const prev = asignaciones[insumoId] ?? [];
    const next = prev.map((a, i) => (i === idx ? { ...a, ...patch } : a));
    setLista(insumoId, next);
  };
  const removeAsignacion = (insumoId: string, idx: number) => {
    const prev = asignaciones[insumoId] ?? [];
    setLista(
      insumoId,
      prev.filter((_, i) => i !== idx),
    );
  };

  /**
   * Clic en el precio de un proveedor. Si ya estaba asignado, lo quita. Si
   * falta cantidad por cubrir, la toma de él; si ya estaba cubierta, sustituye
   * a los demás. Lo que ya va en una OC enviada no se toca.
   */
  const alternarProveedor = (ri: any, scId: string) => {
    const oferta = matrix.get(ri.insumo.id)?.get(scId);
    if (!oferta) return;
    const previas = asignaciones[ri.insumo.id] ?? [];
    const idx = previas.findIndex((a) => a.proveedorId === scId);
    if (idx >= 0) {
      removeAsignacion(ri.insumo.id, idx);
      return;
    }

    const suma = (lista: Asignacion[]) => lista.reduce((s, a) => s + (a.cantidad || 0), 0);
    let base = previas;
    let faltante = Number(ri.cantidad) - suma(previas);
    if (faltante <= 0.0001) {
      base = previas.filter((a) => {
        const pid = provBySolicitud.get(a.proveedorId);
        return pid ? provBloqueado(pid) : false;
      });
      faltante = Number(ri.cantidad) - suma(base);
    }
    if (faltante <= 0.0001) {
      toast.info("Este insumo ya está cubierto por una orden de compra enviada.");
      return;
    }
    setLista(ri.insumo.id, [
      ...base,
      { proveedorId: scId, cantidad: Math.min(faltante, oferta.cantidad) },
    ]);
  };

  const tomarMejorPrecio = (ri: any) => {
    const ofertas = matrix.get(ri.insumo.id);
    if (!ofertas) return;
    const cantReq = Number(ri.cantidad);

    // Conservar asignaciones bloqueadas (OC enviada/autorizada/etc.) y
    // calcular cuánto ya cubren para no duplicarlo.
    const previas = asignaciones[ri.insumo.id] ?? [];
    const bloqueadas: Asignacion[] = [];
    const scIdsBloqueados = new Set<string>();
    let yaCubierto = 0;
    for (const a of previas) {
      const pid = provBySolicitud.get(a.proveedorId);
      if (pid && provBloqueado(pid)) {
        bloqueadas.push(a);
        scIdsBloqueados.add(a.proveedorId);
        yaCubierto += a.cantidad || 0;
      }
    }

    let faltante = cantReq - yaCubierto;
    if (faltante <= 0.0001) {
      if (bloqueadas.length > 0) setLista(ri.insumo.id, bloqueadas);
      return;
    }

    // Candidatos: ofertas disponibles que NO sean de proveedores bloqueados.
    const candidatos = Array.from(ofertas.entries())
      .filter(
        ([scId, o]) => o.disponible && o.precio > 0 && o.cantidad > 0 && !scIdsBloqueados.has(scId),
      )
      .sort((a, b) => precioComparado(a[0], a[1].precio) - precioComparado(b[0], b[1].precio));
    if (candidatos.length === 0) {
      if (bloqueadas.length > 0) setLista(ri.insumo.id, bloqueadas);
      return;
    }

    const nuevas: Asignacion[] = [];
    for (const [scId, o] of candidatos) {
      if (faltante <= 0) break;
      const toma = Math.min(faltante, o.cantidad);
      if (toma <= 0) continue;
      nuevas.push({ proveedorId: scId, cantidad: toma });
      faltante -= toma;
    }
    const final = [...bloqueadas, ...nuevas];
    if (final.length > 0) setLista(ri.insumo.id, final);
  };

  const tomarMejorPrecioTodos = () => {
    reqItems.forEach((ri) => tomarMejorPrecio(ri));
  };

  // Fuente de verdad: SIEMPRE construir desde paquetes persistidos.
  // Solo si el proveedor NO está bloqueado por una OC enviada, se permite que
  // las ediciones en curso (asignaciones) sobreescriban temporalmente sus líneas.
  const resumenPorProveedor = useMemo(() => {
    type Linea = {
      insumoId: string;
      nombre: string;
      unidad: string;
      cantidad: number;
      precio: number;
    };
    const importesPedido = (lineas: Linea[], cargos: CargoAdicional[]) =>
      importesOrden(
        lineas.map((l) => ({ cantidad: l.cantidad, precio_unitario: l.precio })),
        cargos,
      );
    const m = new Map<
      string,
      { proveedor: any; lineas: Linea[]; cargos: CargoAdicional[]; iva: number; total: number }
    >();

    // 1) Base persistida: una tarjeta por proveedor con paquete guardado
    for (const [provId, p] of paqueteByProveedor) {
      const lineas: Linea[] = (p.items ?? []).map((it: any) => {
        const ri = reqItems.find((r) => r.insumo.id === it.insumo_id);
        return {
          insumoId: it.insumo_id,
          nombre: ri?.insumo.nombre ?? "—",
          unidad: ri?.insumo.unidad ?? "",
          cantidad: Number(it.cantidad),
          precio: Number(it.precio_unitario ?? 0),
        };
      });
      const oc = ocByProveedor.get(provId);
      const cargos = leerCargos(oc?.cargos);
      const { subtotal, iva: ivaNuevo } = importesPedido(lineas, cargos);
      // Una orden ya enviada conserva su IVA (las autorizadas antes de incluirlo, 0).
      const enviada = oc && oc.estatus !== "borrador" && oc.estatus !== "rechazada";
      const iva = enviada ? Number(oc.iva) : ivaNuevo;
      const total = subtotal + iva;
      m.set(provId, {
        proveedor: p.proveedor ?? { id: provId, razon_social: "—" },
        lineas,
        cargos,
        iva,
        total,
      });
    }

    // 2) Overlay de ediciones en curso (solo para proveedores no bloqueados
    //    y siempre que existan cotizaciones recibidas para resolver precio)
    const overlay = new Map<string, Linea[]>();
    for (const [insumoId, lista] of Object.entries(asignaciones)) {
      const ri = reqItems.find((r) => r.insumo.id === insumoId);
      if (!ri) continue;
      for (const a of lista) {
        const provId = provBySolicitud.get(a.proveedorId);
        const oferta = matrix.get(insumoId)?.get(a.proveedorId);
        if (!provId || !oferta || a.cantidad <= 0) continue;
        // Solo saltar si hay OC realmente bloqueada (no por estado optimista de envío)
        const oc = ocByProveedor.get(provId);
        if (oc && oc.estatus !== "borrador" && oc.estatus !== "rechazada") continue;
        if (!overlay.has(provId)) overlay.set(provId, []);
        const arr = overlay.get(provId)!;
        const ex = arr.find((l) => l.insumoId === insumoId);
        if (ex) ex.cantidad += a.cantidad;
        else
          arr.push({
            insumoId,
            nombre: ri.insumo.nombre,
            unidad: ri.insumo.unidad ?? "",
            cantidad: a.cantidad,
            precio: oferta.precio,
          });
      }
    }
    for (const [provId, lineas] of overlay) {
      const sc = recibidas.find((s) => provBySolicitud.get(s.id) === provId);
      // El cargo es del proveedor, no del insumo: entra una sola vez y completo.
      const cargos = cargosPorSolicitud.get(solicitudByProveedor.get(provId) ?? "")?.cargos ?? [];
      const { iva, total } = importesPedido(lineas, cargos);
      const prev = m.get(provId);
      m.set(provId, {
        proveedor: prev?.proveedor ?? sc?.proveedor ?? { id: provId, razon_social: "—" },
        lineas,
        cargos,
        iva,
        total,
      });
    }
    return m;
  }, [
    paqueteByProveedor,
    asignaciones,
    matrix,
    provBySolicitud,
    recibidas,
    reqItems,
    ocByProveedor,
    cargosPorSolicitud,
    solicitudByProveedor,
  ]);
  const pedidos = Array.from(resumenPorProveedor.values());
  const totalPedidos = pedidos.reduce((s, p) => s + p.total, 0);
  const ivaPedidos = pedidos.reduce((s, p) => s + p.iva, 0);
  const cargosPedidos = pedidos.reduce((s, p) => s + totalCargos(p.cargos), 0);

  const insumosAsignados = Object.keys(asignaciones).length;
  const insumosCubiertos = reqItems.filter((ri) => {
    const lista = asignaciones[ri.insumo.id];
    if (!lista) return false;
    const suma = lista.reduce((s, a) => s + (a.cantidad || 0), 0);
    return Math.abs(suma - Number(ri.cantidad)) < 0.0001;
  }).length;

  // ===== Mutaciones =====
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["cotizacion", requisicionId] });
    qc.invalidateQueries({ queryKey: ["requisiciones"] });
    qc.invalidateQueries({ queryKey: ["pendientes"] });
  };

  const enviarMut = useMutation({
    mutationFn: async (proveedorId: string) => {
      // Construir líneas directamente desde asignaciones+matrix, sin depender
      // del resumen derivado (que puede invalidarse por estado optimista).
      const lineasDirectas: { insumoId: string; cantidad: number; precio: number }[] = [];
      for (const [insumoId, lista] of Object.entries(asignaciones)) {
        for (const a of lista) {
          const provId = provBySolicitud.get(a.proveedorId);
          if (provId !== proveedorId) continue;
          const oferta = matrix.get(insumoId)?.get(a.proveedorId);
          if (!oferta || a.cantidad <= 0) continue;
          const ex = lineasDirectas.find((l) => l.insumoId === insumoId);
          if (ex) ex.cantidad += a.cantidad;
          else lineasDirectas.push({ insumoId, cantidad: a.cantidad, precio: oferta.precio });
        }
      }
      // Fallback: si no hay asignaciones en curso, usar el paquete persistido
      let insumos = lineasDirectas.map((l) => ({
        insumo_id: l.insumoId,
        cantidad: l.cantidad,
        precio_unitario: l.precio,
      }));
      if (insumos.length === 0) {
        const entry = resumenPorProveedor.get(proveedorId);
        if (entry && entry.lineas.length > 0) {
          insumos = entry.lineas.map((l) => ({
            insumo_id: l.insumoId,
            cantidad: l.cantidad,
            precio_unitario: l.precio,
          }));
        }
      }
      if (insumos.length === 0) throw new Error("Sin líneas para este proveedor");

      // Candado: ninguna línea puede superar la cantidad cotizada por el proveedor
      const scId = solicitudByProveedor.get(proveedorId);
      for (const l of insumos) {
        const oferta = scId ? matrix.get(l.insumo_id)?.get(scId) : undefined;
        if (oferta && l.cantidad > oferta.cantidad + 0.0001) {
          const ri = reqItems.find((r) => r.insumo.id === l.insumo_id);
          throw new Error(
            `La cantidad asignada (${l.cantidad}) supera lo cotizado (${oferta.cantidad}) por el proveedor para ${ri?.insumo.nombre ?? "el insumo"}`,
          );
        }
      }
      const paqueteExistente = paqueteByProveedor.get(proveedorId);

      const r = await guardarFn({
        data: {
          requisicionId,
          paqueteId: paqueteExistente?.id ?? undefined,
          proveedorId,
          insumos,
        },
      });
      const paqueteId = (r as any).id;
      const ocRes = await generarFn({
        data: { paqueteId, cargos: resumenPorProveedor.get(proveedorId)?.cargos ?? [] },
      });
      await enviarFn({ data: { ocId: (ocRes as any).id } });
      return proveedorId;
    },
    onMutate: (proveedorId) => {
      setOptimisticPendiente((s) => {
        const n = new Set(s);
        n.add(proveedorId);
        return n;
      });
    },
    onSuccess: () => {
      toast.success("OC enviada al supervisor");
      setEnviandoProv(null);
      invalidate();
    },
    onError: (e: any, proveedorId) => {
      toast.error(e?.message ?? "Error");
      setEnviandoProv(null);
      setOptimisticPendiente((s) => {
        if (!s.has(proveedorId)) return s;
        const n = new Set(s);
        n.delete(proveedorId);
        return n;
      });
    },
  });

  const autorizarMut = useMutation({
    mutationFn: (ocId: string) => autorizarFn({ data: { ocId } }),
    onSuccess: () => {
      toast.success("OC autorizada");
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

  const eliminarMut = useMutation({
    mutationFn: (paqueteId: string) => eliminarFn({ data: { paqueteId } }),
    onSuccess: () => {
      toast.success("Asignación eliminada");
      invalidate();
    },
    onError: (e: any) => toast.error(e?.message ?? "Error"),
  });

  const [rechazoDialog, setRechazoDialog] = useState<{ ocId: string; folio: string } | null>(null);
  const [motivoRechazo, setMotivoRechazo] = useState("");
  const rechazarMut = useMutation({
    mutationFn: ({ ocId, motivo }: { ocId: string; motivo: string }) =>
      rechazarFn({ data: { ocId, motivo } }),
    onSuccess: () => {
      toast.success("OC rechazada");
      setRechazoDialog(null);
      setMotivoRechazo("");
      invalidate();
    },
    onError: (e: any) => toast.error(e?.message ?? "Error"),
  });

  const sinCotizar = reqItems.filter((ri) => !matrix.has(ri.insumo.id)).length;
  return (
    <div className="space-y-3">
      {sinRecibidas && resumenPorProveedor.size === 0 && (
        <Card className="p-8 text-center border-dashed">
          <p className="text-sm text-muted-foreground">
            Aún no hay cotizaciones recibidas. Captura las respuestas de tus proveedores para
            comparar precios aquí.
          </p>
        </Card>
      )}

      {sinRecibidas && resumenPorProveedor.size > 0 && (
        <p className="text-xs text-muted-foreground bg-muted/40 border border-dashed rounded p-2">
          Las solicitudes de cotización originales ya no están disponibles, pero se muestran los
          pedidos enviados a partir de los paquetes guardados.
        </p>
      )}

      {sinCotizar > 0 && !sinRecibidas && (
        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded p-2">
          {sinCotizar} insumo{sinCotizar === 1 ? "" : "s"} de la requisición sin cotización todavía.
        </p>
      )}

      {!sinRecibidas && (
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <p className="text-xs text-muted-foreground">
            <strong className="text-foreground">{insumosAsignados}</strong> de{" "}
            <strong className="text-foreground">{reqItems.length}</strong> insumos asignados
            {", "}
            <strong className="text-foreground">{insumosCubiertos}</strong> con la cantidad
            completa.
            {isAdmin &&
              " Haz clic en un precio para asignarlo; ajusta la cantidad para repartir entre varios."}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {hayCargos && (
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <Switch checked={puestoEnObra} onCheckedChange={setPuestoEnObra} />
                Ver costo puesto en obra
              </label>
            )}
            {isAdmin && (
              <Button size="sm" variant="outline" onClick={tomarMejorPrecioTodos}>
                <Sparkles className="size-4 mr-1" />
                Asignar mejor precio en todos
              </Button>
            )}
          </div>
        </div>
      )}

      {!sinRecibidas && hayCargos && puestoEnObra && (
        <p className="rounded-md bg-muted p-3 text-xs">
          Los precios incluyen los cargos de cada proveedor, repartidos entre todo lo que cotizó. Es
          solo una vista: las órdenes de compra salen con el precio cotizado y el cargo aparte.
        </p>
      )}

      {!sinRecibidas && (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="sticky left-0 z-30 min-w-[140px] max-w-[260px] border-r pl-4 text-xs">
                  Insumo
                </TableHead>
                {recibidas.map((sc) => (
                  <TableHead key={sc.id} className="min-w-[150px] px-3 py-2 text-right text-xs">
                    <span className="block font-semibold text-foreground">
                      {sc.proveedor?.razon_social ?? "—"}
                    </span>
                    <span className="block font-mono font-normal">{sc.folio}</span>
                  </TableHead>
                ))}
                <TableHead className="min-w-[120px] border-l pr-4 text-right text-xs">
                  Asignado
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {reqItems.map((ri) => {
                const ofertas = matrix.get(ri.insumo.id);
                const preciosValidos = Array.from(ofertas ?? [])
                  .filter(([, o]) => o.disponible && o.precio > 0)
                  .map(([scId, o]) => precioComparado(scId, o.precio));
                // Con una sola oferta no hay nada que comparar.
                const minPrecio = preciosValidos.length > 1 ? Math.min(...preciosValidos) : null;
                const cantReq = Number(ri.cantidad);
                const unidad = ri.insumo.unidad ?? "";
                const lista = asignaciones[ri.insumo.id] ?? [];
                const sumaAsignada = lista.reduce((s, a) => s + (a.cantidad || 0), 0);
                const diferencia = +(sumaAsignada - cantReq).toFixed(2);

                return (
                  <TableRow key={ri.id} className="hover:bg-transparent">
                    <TableCell className="sticky left-0 z-10 min-w-[140px] max-w-[260px] border-r bg-card pl-4 align-top">
                      <span className="block font-medium">{ri.insumo.nombre}</span>
                      <span className="block text-xs tabular-nums text-muted-foreground">
                        {cantReq} {unidad}
                      </span>
                    </TableCell>
                    {recibidas.map((sc) => {
                      const oferta = ofertas?.get(sc.id);
                      const idx = lista.findIndex((a) => a.proveedorId === sc.id);
                      const provId = provBySolicitud.get(sc.id);
                      return (
                        <TableCell key={sc.id} className="p-1 align-top">
                          {!oferta || !oferta.disponible || oferta.precio <= 0 ? (
                            <p className="px-2 py-1.5 text-right text-xs text-muted-foreground">
                              No cotizó
                            </p>
                          ) : (
                            <OfertaProveedor
                              insumo={ri.insumo.nombre}
                              proveedor={sc.proveedor?.razon_social ?? "—"}
                              unidad={unidad}
                              requerido={cantReq}
                              oferta={{
                                ...oferta,
                                precio: precioComparado(sc.id, oferta.precio),
                              }}
                              mejorPrecio={precioComparado(sc.id, oferta.precio) === minPrecio}
                              asignado={idx >= 0 ? lista[idx].cantidad : null}
                              bloqueado={provId ? provBloqueado(provId) : false}
                              editable={isAdmin}
                              onAlternar={() => alternarProveedor(ri, sc.id)}
                              onCantidad={(cantidad) =>
                                updateAsignacion(ri.insumo.id, idx, { cantidad })
                              }
                            />
                          )}
                        </TableCell>
                      );
                    })}
                    <TableCell className="border-l pr-4 text-right align-top tabular-nums">
                      {preciosValidos.length === 0 ? (
                        <span className="text-xs text-muted-foreground">Sin ofertas</span>
                      ) : lista.length === 0 ? (
                        <span className="text-xs text-muted-foreground">Sin asignar</span>
                      ) : (
                        <>
                          <span className="block font-medium">
                            {sumaAsignada} {unidad}
                          </span>
                          <span
                            className={`block text-xs font-medium ${
                              diferencia === 0
                                ? "text-emerald-700"
                                : diferencia > 0
                                  ? "text-red-700"
                                  : "text-amber-800"
                            }`}
                          >
                            {diferencia === 0
                              ? "Completo"
                              : diferencia > 0
                                ? `Sobran ${diferencia}`
                                : `Faltan ${-diferencia}`}
                          </span>
                        </>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
            <tfoot className="border-t bg-muted">
              {hayCargos && !puestoEnObra && (
                <>
                  <tr>
                    <TableCell className="sticky left-0 z-10 border-r bg-muted pb-1 pl-4 align-top">
                      Subtotal de insumos
                    </TableCell>
                    {recibidas.map((sc) => (
                      <TableCell key={sc.id} className="px-3 pb-1 text-right tabular-nums">
                        {mxn(totales.get(sc.id) ?? 0)}
                      </TableCell>
                    ))}
                    <TableCell className="border-l" />
                  </tr>
                  <tr>
                    <TableCell className="sticky left-0 z-10 border-r bg-muted py-1 pl-4 align-top">
                      Cargos adicionales
                    </TableCell>
                    {recibidas.map((sc) => {
                      const info = cargosPorSolicitud.get(sc.id);
                      return (
                        <TableCell
                          key={sc.id}
                          className="px-3 py-1 text-right align-top tabular-nums"
                        >
                          {info && info.total > 0 ? (
                            <>
                              {mxn(info.total)}
                              {info.cargos.map((c, i) => (
                                <span key={i} className="block text-xs text-muted-foreground">
                                  {c.concepto}
                                  {info.cargos.length > 1 && ` ${mxn(c.monto)}`}
                                </span>
                              ))}
                            </>
                          ) : (
                            <span className="text-xs text-muted-foreground">Sin cargos</span>
                          )}
                        </TableCell>
                      );
                    })}
                    <TableCell className="border-l" />
                  </tr>
                </>
              )}
              <tr>
                <TableCell className="sticky left-0 z-10 border-r bg-muted pl-4 align-top">
                  <span className="block font-semibold">
                    {hayCargos ? "Total con cargos" : "Total ofertado"}
                  </span>
                  <span className="block text-xs text-muted-foreground">Antes de IVA</span>
                </TableCell>
                {recibidas.map((sc) => {
                  const cotizados = reqItems.filter((ri) => {
                    const o = matrix.get(ri.insumo.id)?.get(sc.id);
                    return o && o.disponible && o.precio > 0;
                  }).length;
                  return (
                    <TableCell key={sc.id} className="px-3 text-right tabular-nums">
                      <span className="block font-semibold">
                        {mxn(
                          (totales.get(sc.id) ?? 0) + (cargosPorSolicitud.get(sc.id)?.total ?? 0),
                        )}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {cotizados} de {reqItems.length} insumos
                      </span>
                    </TableCell>
                  );
                })}
                <TableCell className="border-l" />
              </tr>
            </tfoot>
          </Table>
        </Card>
      )}

      {/* Tarjetas por proveedor */}
      {resumenPorProveedor.size > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 pt-2">
            <h3 className="text-sm font-semibold">Pedido por proveedor</h3>
            <p className="text-sm tabular-nums">
              {(cargosPedidos > 0 || ivaPedidos > 0) && (
                <span className="text-muted-foreground">
                  Insumos {mxn(totalPedidos - cargosPedidos - ivaPedidos)}
                  {cargosPedidos > 0 && ` + cargos ${mxn(cargosPedidos)}`}
                  {ivaPedidos > 0 && ` + IVA ${mxn(ivaPedidos)}`} ={" "}
                </span>
              )}
              <strong>{mxn(totalPedidos)}</strong>
            </p>
          </div>
          {Array.from(resumenPorProveedor.entries()).map(([provId, info]) => {
            const oc = ocByProveedor.get(provId);
            const paquete = paqueteByProveedor.get(provId);
            const isOptimisticPendiente = optimisticPendiente.has(provId);
            const estatus = (isOptimisticPendiente ? "pendiente_autorizacion" : oc?.estatus) as
              string | undefined;
            const badge = estatus ? OC_BADGE[estatus] : null;
            const bloqueado = provBloqueado(provId) || isOptimisticPendiente;
            const enviandoEsta = enviandoProv === provId;
            const puedeEnviar =
              puedeGestionar &&
              puedeCrearOC &&
              !bloqueado &&
              !enviandoEsta &&
              info.lineas.length > 0 &&
              info.lineas.every((l) => l.precio > 0);

            return (
              <Card key={provId} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-semibold">{info.proveedor.razon_social}</h3>
                      {badge && <Badge className={badge.className}>{badge.label}</Badge>}
                      {oc?.folio && (
                        <span className="text-xs text-muted-foreground">{oc.folio}</span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {info.lineas.length} línea{info.lineas.length === 1 ? "" : "s"}
                    </p>
                  </div>
                  <p className="text-lg font-semibold tabular-nums">{mxn(info.total)}</p>
                </div>

                <div className="border rounded-md overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Insumo</TableHead>
                        <TableHead className="text-right">Cantidad</TableHead>
                        <TableHead className="text-right">P. Unitario</TableHead>
                        <TableHead className="text-right">Subtotal</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {info.lineas.map((l) => (
                        <TableRow key={l.insumoId}>
                          <TableCell>{l.nombre}</TableCell>
                          <TableCell className="text-right tabular-nums">
                            {l.cantidad} {l.unidad}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">{mxn(l.precio)}</TableCell>
                          <TableCell className="text-right tabular-nums">
                            {mxn(l.cantidad * l.precio)}
                          </TableCell>
                        </TableRow>
                      ))}
                      {info.cargos.map((c, i) => (
                        <TableRow key={`cargo-${i}`}>
                          <TableCell colSpan={3}>
                            {c.concepto}{" "}
                            <span className="text-xs text-muted-foreground">(cargo adicional)</span>
                          </TableCell>
                          <TableCell className="text-right tabular-nums">{mxn(c.monto)}</TableCell>
                        </TableRow>
                      ))}
                      <RenglonesIva subtotal={info.total - info.iva} iva={info.iva} columnas={3} />
                    </TableBody>
                  </Table>
                </div>

                {/* Acciones por estatus */}
                <div className="flex items-center justify-end gap-2 flex-wrap">
                  {/* Sin OC o borrador o rechazada → admin envía */}
                  {(!estatus || estatus === "borrador" || estatus === "rechazada") &&
                    (puedeGestionar || puedeCrearOC) && (
                      <>
                        {paquete && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={async () => {
                              const confirmed = await confirm({
                                title: "¿Quitar esta asignación?",
                                description:
                                  "Se borrará el paquete y la OC en borrador asociados al proveedor.",
                                confirmLabel: "Quitar asignación",
                                destructive: true,
                              });
                              if (confirmed) {
                                eliminarMut.mutate(paquete.id);
                              }
                            }}
                            disabled={eliminarMut.isPending}
                          >
                            Quitar asignación
                          </Button>
                        )}
                        <Button
                          size="sm"
                          onClick={() => {
                            setEnviandoProv(provId);
                            enviarMut.mutate(provId);
                          }}
                          disabled={!puedeEnviar}
                        >
                          <Send className="size-4 mr-1" />
                          {enviandoEsta
                            ? "Enviando…"
                            : estatus === "rechazada"
                              ? "Reenviar a supervisor"
                              : "Enviar a supervisor"}
                        </Button>
                      </>
                    )}

                  {/* Pendiente → supervisor autoriza/rechaza */}
                  {estatus === "pendiente_autorizacion" && (
                    <>
                      {(!puedeRevisarOC || !oc || oc.estatus !== "pendiente_autorizacion") && (
                        <Button size="sm" variant="outline" disabled>
                          <Clock className="size-4 mr-1" />
                          Pendiente de autorización
                        </Button>
                      )}
                      {puedeRevisarOC && oc && oc.estatus === "pendiente_autorizacion" && (
                        <>
                          {puedeRechazar && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setRechazoDialog({ ocId: oc.id, folio: oc.folio })}
                              disabled={rechazarMut.isPending}
                            >
                              <XCircle className="size-4 mr-1" />
                              Rechazar
                            </Button>
                          )}
                          {puedeAutorizar && (
                            <Button
                              size="sm"
                              onClick={() => autorizarMut.mutate(oc.id)}
                              disabled={autorizarMut.isPending}
                            >
                              <CheckCircle2 className="size-4 mr-1" />
                              Autorizar
                            </Button>
                          )}
                        </>
                      )}
                    </>
                  )}

                  {/* Autorizada */}
                  {estatus === "autorizada" && (
                    <p className="text-sm flex items-center gap-1 text-emerald-700">
                      <CheckCircle2 className="size-4" /> Autorizada
                    </p>
                  )}

                  {/* Pagada */}
                  {estatus === "pagada" && <p className="text-sm text-blue-700">Pagada</p>}
                </div>

                {/* Detalle de rechazo */}
                {estatus === "rechazada" && oc?.notas_supervisor && (
                  <div className="text-sm text-rose-700 bg-rose-50 p-2 rounded-md flex items-start gap-2">
                    <div className="flex-1">
                      <strong>Motivo del rechazo:</strong> {oc.notas_supervisor}
                    </div>
                    {puedeRechazar && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="shrink-0"
                        onClick={() => reabrirMut.mutate(oc.id)}
                        disabled={reabrirMut.isPending}
                      >
                        <RotateCcw className="size-3 mr-1" />
                        Reabrir
                      </Button>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Diálogo de rechazo */}
      <Dialog
        open={!!rechazoDialog}
        onOpenChange={(o) => {
          if (!o) {
            setRechazoDialog(null);
            setMotivoRechazo("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rechazar OC {rechazoDialog?.folio}</DialogTitle>
            <DialogDescription>
              Escribe el motivo del rechazo. El equipo administrativo verá esta nota para corregir y
              reenviar.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            placeholder="Motivo del rechazo…"
            value={motivoRechazo}
            onChange={(e) => setMotivoRechazo(e.target.value)}
            rows={4}
          />
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setRechazoDialog(null);
                setMotivoRechazo("");
              }}
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              disabled={!motivoRechazo.trim() || rechazarMut.isPending}
              onClick={() => {
                if (!rechazoDialog) return;
                rechazarMut.mutate({ ocId: rechazoDialog.ocId, motivo: motivoRechazo.trim() });
              }}
            >
              Rechazar OC
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function OfertaProveedor({
  insumo,
  proveedor,
  unidad,
  requerido,
  oferta,
  mejorPrecio,
  asignado,
  bloqueado,
  editable,
  onAlternar,
  onCantidad,
}: {
  insumo: string;
  proveedor: string;
  unidad: string;
  requerido: number;
  oferta: { precio: number; cantidad: number };
  mejorPrecio: boolean;
  asignado: number | null;
  bloqueado: boolean;
  editable: boolean;
  onAlternar: () => void;
  onCantidad: (cantidad: number) => void;
}) {
  const elegido = asignado !== null;
  const activo = editable && !bloqueado;
  const Marca = bloqueado ? Lock : Check;
  return (
    <div
      className={`rounded-md border ${elegido ? "border-primary bg-card" : "border-transparent"}`}
    >
      <button
        type="button"
        disabled={!activo}
        aria-pressed={elegido}
        aria-label={`Asignar ${insumo} a ${proveedor} a ${mxn(oferta.precio)} por ${unidad || "unidad"}`}
        onClick={onAlternar}
        className="block w-full rounded-md px-2 py-1.5 text-right tabular-nums transition-colors enabled:cursor-pointer enabled:hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
      >
        <span className="flex items-center justify-end gap-1.5 text-base font-semibold leading-6">
          {elegido && (
            <Marca
              className={`size-4 shrink-0 ${bloqueado ? "text-muted-foreground" : "text-primary-ink"}`}
              aria-hidden
            />
          )}
          {mxn(oferta.precio)}
        </span>
        <span className="block text-xs text-muted-foreground">
          Importe {mxn(oferta.cantidad * oferta.precio)}
        </span>
        {oferta.cantidad !== requerido && (
          <span
            className={`block text-xs font-medium ${oferta.cantidad < requerido ? "text-amber-800" : "text-muted-foreground"}`}
          >
            Cotizó {oferta.cantidad} {unidad}
          </span>
        )}
        {mejorPrecio && (
          <span className="block text-xs font-medium text-emerald-700">Mejor precio</span>
        )}
      </button>
      {elegido && (
        <label className="flex items-center justify-end gap-1.5 px-2 pb-2 text-xs text-muted-foreground">
          <span className="sr-only">
            Cantidad de {insumo} para {proveedor}
          </span>
          <Input
            type="number"
            min="0"
            step="0.01"
            max={oferta.cantidad}
            disabled={!activo}
            className="h-8 w-20 px-2 text-right tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            value={asignado || ""}
            onChange={(e) => {
              const cantidad = Number(e.target.value) || 0;
              if (cantidad > oferta.cantidad) {
                toast.error(`${proveedor} solo cotizó ${oferta.cantidad} ${unidad} de ${insumo}`);
              }
              onCantidad(Math.min(cantidad, oferta.cantidad));
            }}
          />
          {unidad}
        </label>
      )}
    </div>
  );
}
