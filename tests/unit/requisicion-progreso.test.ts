import { describe, expect, it } from "vitest";
import { diasDesde, fechaCivil, formatFechaCivil } from "../../src/lib/fecha-civil";
import {
  estadosPorInsumo,
  insumosVencidos,
  progresoEtapas,
  siguientePaso,
} from "../../src/lib/requisicion-progreso";

const TODO = { gestionar: true, crearOC: true, autorizar: true, recibir: true, pagar: true };
const NADA = { gestionar: false, crearOC: false, autorizar: false, recibir: false, pagar: false };

const item = (id: string, cantidad = 5, fecha_requerida: string | null = null) => ({
  id: `r-${id}`,
  cantidad,
  fecha_requerida,
  insumo: { id },
});
const solicitud = (estatus: string, ids: string[], precio: number | null = 10) => ({
  estatus,
  items: ids.map((insumo_id) => ({ insumo_id, precio_unitario: precio, disponible: true })),
});
const oc = (estatus: string, cantidades: Record<string, number>, extra = {}) => ({
  estatus,
  total: 100,
  monto_pagado: 0,
  estado_pago: "pendiente",
  recepcion_completa: false,
  recibido_por_insumo: {},
  paquete: {
    items: Object.entries(cantidades).map(([id, cantidad]) => ({ cantidad, insumo: { id } })),
  },
  ...extra,
});
const evaluar = (datos: any, permisos = TODO) => {
  const estados = estadosPorInsumo(datos);
  return {
    estados,
    etapas: progresoEtapas(datos, estados),
    paso: siguientePaso(datos, estados, permisos),
  };
};

describe("fechas de calendario", () => {
  it("conserva el día capturado sin importar la zona horaria", () => {
    expect(fechaCivil("2026-12-21").getDate()).toBe(21);
    expect(formatFechaCivil("2026-12-21")).toContain("21");
    expect(formatFechaCivil(null)).toBe("—");
  });

  it("cuenta días de calendario, no periodos de 24 horas", () => {
    const noche = new Date(2026, 11, 21, 23, 50);
    expect(diasDesde("2026-12-20", noche)).toBe(1);
    expect(diasDesde("2026-12-21", noche)).toBe(0);
    expect(diasDesde("2026-12-22", noche)).toBe(-1);
  });
});

describe("insumos vencidos", () => {
  it("ignora los que ya se recibieron y los que vencen hoy", () => {
    const items = [
      item("a", 5, "2026-12-20"),
      item("b", 5, "2026-12-20"),
      item("c", 5, "2026-12-21"),
      item("d"),
    ];
    const estados = estadosPorInsumo({
      items,
      solicitudes: [],
      ocs: [oc("recibida", { b: 5 }, { recibido_por_insumo: { b: 5 } })],
    });
    expect(insumosVencidos(items, estados, new Date(2026, 11, 21, 9))).toBe(1);
  });
});

describe("avance de la requisición", () => {
  it("recién enviada: pide cotizar todos los insumos", () => {
    const { etapas, paso } = evaluar({
      estatus: "enviada",
      items: [item("a"), item("b")],
      solicitudes: [],
      ocs: [],
    });
    expect(paso).toEqual({
      mensaje: "2 insumos sin cotizar",
      accion: { etiqueta: "Solicitar cotización", etapa: "solicitudes", nuevaSolicitud: true },
    });
    expect(etapas).toEqual({
      requisicion: "completa",
      solicitudes: "pendiente",
      comparativa: "pendiente",
      ocs: "pendiente",
      recepciones: "pendiente",
    });
  });

  it("una respuesta sin precio o descartada no cuenta como cotización", () => {
    const { estados } = evaluar({
      estatus: "en_cotizacion",
      items: [item("a"), item("b"), item("c")],
      solicitudes: [
        solicitud("recibida", ["a"], null),
        solicitud("descartada", ["b"]),
        solicitud("enviada", ["c"], null),
      ],
      ocs: [],
    });
    expect(Object.fromEntries(estados)).toEqual({
      a: "sin_cotizar",
      b: "sin_cotizar",
      c: "en_cotizacion",
    });
  });

  it("con todo cotizado sigue comparar, aunque otra solicitud no tenga respuesta", () => {
    const { etapas, paso } = evaluar({
      estatus: "en_cotizacion",
      items: [item("a")],
      solicitudes: [solicitud("recibida", ["a"]), solicitud("enviada", ["a"], null)],
      ocs: [],
    });
    expect(etapas.solicitudes).toBe("completa");
    expect(etapas.comparativa).toBe("en_curso");
    expect(paso.accion?.etapa).toBe("comparativa");
  });

  it("elige el primer pendiente que el usuario puede resolver", () => {
    const datos = {
      estatus: "pendiente_autorizacion",
      items: [item("a"), item("b")],
      solicitudes: [solicitud("recibida", ["a"])],
      ocs: [oc("pendiente_autorizacion", { a: 5 })],
    };
    expect(evaluar(datos).paso.mensaje).toBe("1 orden de compra por autorizar");
    expect(evaluar(datos, { ...NADA, gestionar: true }).paso.mensaje).toBe("1 insumo sin cotizar");
    expect(evaluar(datos, NADA).paso).toEqual({ mensaje: "1 orden de compra por autorizar" });
  });

  it("distingue pedido y recepción parciales", () => {
    const { estados } = evaluar({
      estatus: "oc_generada",
      items: [item("a", 5), item("b", 5), item("c", 2), item("c", 3)],
      solicitudes: [],
      ocs: [
        oc("autorizada", { a: 3 }),
        oc("recibida_parcial", { b: 5, c: 5 }, { recibido_por_insumo: { b: 2 } }),
      ],
    });
    expect(Object.fromEntries(estados)).toEqual({
      a: "pedido_parcial",
      b: "recibido_parcial",
      c: "pedido",
    });
  });

  it("una orden rechazada reabre la comparativa y se avisa una sola vez", () => {
    const { etapas, paso } = evaluar({
      estatus: "en_cotizacion",
      items: [item("a")],
      solicitudes: [solicitud("recibida", ["a"])],
      ocs: [oc("rechazada", { a: 5 })],
    });
    expect(etapas.comparativa).toBe("en_curso");
    expect(paso.accion?.etiqueta).toBe("Revisar rechazo");
  });

  it("con el material completo solo queda pagar", () => {
    const { etapas, paso } = evaluar({
      estatus: "oc_generada",
      items: [item("a")],
      solicitudes: [solicitud("recibida", ["a"])],
      ocs: [oc("recibida", { a: 5 }, { recepcion_completa: true, recibido_por_insumo: { a: 5 } })],
    });
    expect(etapas.recepciones).toBe("completa");
    expect(paso.accion?.etiqueta).toBe("Registrar pago");
  });

  it("completada no deja pendientes", () => {
    const { etapas, paso } = evaluar({
      estatus: "completada",
      items: [item("a")],
      solicitudes: [],
      ocs: [],
    });
    expect(new Set(Object.values(etapas))).toEqual(new Set(["completa"]));
    expect(paso).toEqual({ mensaje: "Requisición completada" });
  });
});
