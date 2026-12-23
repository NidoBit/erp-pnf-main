import { diasDesde } from "@/lib/fecha-civil";

export type EtapaRequisicion =
  "requisicion" | "solicitudes" | "comparativa" | "ocs" | "recepciones";
export type EstadoEtapa = "completa" | "en_curso" | "pendiente";

export type EstadoInsumo =
  | "sin_cotizar"
  | "en_cotizacion"
  | "cotizado"
  | "por_autorizar"
  | "pedido_parcial"
  | "pedido"
  | "recibido_parcial"
  | "recibido";

export interface PermisosRequisicion {
  gestionar: boolean;
  crearOC: boolean;
  autorizar: boolean;
  recibir: boolean;
  pagar: boolean;
}

export interface SiguientePaso {
  mensaje: string;
  /** Sin acción, el paso le toca a alguien más o ya no queda ninguno. */
  accion?: { etiqueta: string; etapa: EtapaRequisicion; nuevaSolicitud?: boolean };
}

interface ItemRequisicion {
  id: string;
  cantidad: number | string;
  fecha_requerida?: string | null;
  insumo?: { id: string } | null;
}

interface SolicitudCotizacion {
  estatus: string;
  items?: Array<{
    insumo_id: string;
    precio_unitario?: number | string | null;
    disponible?: boolean | null;
  }> | null;
}

interface OrdenCompra {
  estatus: string;
  total?: number | string | null;
  monto_pagado?: number | string | null;
  estado_pago?: string | null;
  recepcion_completa?: boolean;
  recibido_por_insumo?: Record<string, number>;
  paquete?: {
    items?: Array<{ cantidad: number | string; insumo?: { id: string } | null }> | null;
  } | null;
}

interface DatosRequisicion {
  estatus?: string | null;
  items: ItemRequisicion[];
  solicitudes: SolicitudCotizacion[];
  ocs: OrdenCompra[];
}

const TOLERANCIA = 1e-6;
const OC_EN_FIRME = new Set(["autorizada", "enviada", "recibida_parcial", "recibida", "pagada"]);
const OC_CON_PROVEEDOR = new Set(["enviada", "recibida_parcial", "recibida", "pagada"]);

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

const estaPagada = (oc: OrdenCompra) => {
  const pagado = Number(oc.monto_pagado ?? 0);
  return oc.estado_pago === "pagado" || (pagado > 0 && pagado + 0.01 >= Number(oc.total ?? 0));
};

/** Estado de cada insumo de la requisición, por id de insumo. */
export function estadosPorInsumo({
  items,
  solicitudes,
  ocs,
}: Omit<DatosRequisicion, "estatus">): Map<string, EstadoInsumo> {
  // Un mismo insumo puede venir en dos renglones con fechas distintas.
  const requerido = new Map<string, number>();
  for (const it of items) {
    if (!it.insumo) continue;
    requerido.set(it.insumo.id, (requerido.get(it.insumo.id) ?? 0) + Number(it.cantidad));
  }

  const cotizados = new Set<string>();
  const solicitados = new Set<string>();
  for (const sc of solicitudes) {
    if (sc.estatus === "descartada") continue;
    for (const it of sc.items ?? []) {
      if (sc.estatus !== "recibida") solicitados.add(it.insumo_id);
      else if (it.disponible !== false && Number(it.precio_unitario ?? 0) > 0)
        cotizados.add(it.insumo_id);
    }
  }

  const pedido = new Map<string, number>();
  const porAutorizar = new Set<string>();
  const recibido = new Map<string, number>();
  for (const oc of ocs) {
    for (const it of oc.paquete?.items ?? []) {
      if (!it.insumo) continue;
      const id = it.insumo.id;
      if (oc.estatus === "pendiente_autorizacion") porAutorizar.add(id);
      if (OC_EN_FIRME.has(oc.estatus)) pedido.set(id, (pedido.get(id) ?? 0) + Number(it.cantidad));
    }
    for (const [id, cantidad] of Object.entries(oc.recibido_por_insumo ?? {})) {
      recibido.set(id, (recibido.get(id) ?? 0) + Number(cantidad));
    }
  }

  const estados = new Map<string, EstadoInsumo>();
  for (const [id, total] of requerido) {
    const llego = recibido.get(id) ?? 0;
    const encargado = pedido.get(id) ?? 0;
    let estado: EstadoInsumo = "sin_cotizar";
    if (llego > 0) estado = llego + TOLERANCIA >= total ? "recibido" : "recibido_parcial";
    else if (encargado > 0) estado = encargado + TOLERANCIA >= total ? "pedido" : "pedido_parcial";
    else if (porAutorizar.has(id)) estado = "por_autorizar";
    else if (cotizados.has(id)) estado = "cotizado";
    else if (solicitados.has(id)) estado = "en_cotizacion";
    estados.set(id, estado);
  }
  return estados;
}

/** Renglones cuya fecha requerida ya pasó y cuyo material no ha llegado completo. */
export function insumosVencidos(
  items: ItemRequisicion[],
  estados: Map<string, EstadoInsumo>,
  hoy: Date = new Date(),
): number {
  return items.filter(
    (it) =>
      it.fecha_requerida &&
      diasDesde(it.fecha_requerida, hoy) > 0 &&
      estados.get(it.insumo?.id ?? "") !== "recibido",
  ).length;
}

const cuenta = (estados: Map<string, EstadoInsumo>, ...buscados: EstadoInsumo[]) =>
  Array.from(estados.values()).filter((e) => buscados.includes(e)).length;

export function progresoEtapas(
  datos: DatosRequisicion,
  estados: Map<string, EstadoInsumo>,
): Record<EtapaRequisicion, EstadoEtapa> {
  const { estatus, solicitudes, ocs } = datos;
  if (estatus === "completada") {
    return {
      requisicion: "completa",
      solicitudes: "completa",
      comparativa: "completa",
      ocs: "completa",
      recepciones: "completa",
    };
  }

  const hayInsumos = estados.size > 0;
  const vigentes = ocs.filter((oc) => oc.estatus !== "rechazada");
  const cotizada = hayInsumos && cuenta(estados, "sin_cotizar", "en_cotizacion") === 0;
  const asignada =
    cotizada && cuenta(estados, "cotizado") === 0 && !ocs.some((oc) => oc.estatus === "rechazada");
  const conProveedor =
    asignada && vigentes.length > 0 && vigentes.every((oc) => OC_CON_PROVEEDOR.has(oc.estatus));
  const surtida = conProveedor && vigentes.every((oc) => oc.recepcion_completa);

  const etapa = (completa: boolean, iniciada: boolean): EstadoEtapa =>
    completa ? "completa" : iniciada ? "en_curso" : "pendiente";

  return {
    requisicion: etapa(estatus !== "borrador", true),
    solicitudes: etapa(
      cotizada,
      solicitudes.some((sc) => sc.estatus !== "descartada"),
    ),
    comparativa: etapa(asignada, ocs.length > 0 || cuenta(estados, "cotizado") > 0),
    ocs: etapa(conProveedor, ocs.length > 0),
    recepciones: etapa(
      surtida,
      vigentes.some((oc) => OC_CON_PROVEEDOR.has(oc.estatus)),
    ),
  };
}

/**
 * Lo que sigue en la requisición. Entre los pendientes elige el primero que el
 * usuario puede resolver; si ninguno le toca, explica qué se está esperando.
 */
export function siguientePaso(
  datos: DatosRequisicion,
  estados: Map<string, EstadoInsumo>,
  permisos: PermisosRequisicion,
): SiguientePaso {
  const { estatus, solicitudes, ocs } = datos;
  if (estatus === "completada") return { mensaje: "Requisición completada" };
  if (estatus === "rechazada") return { mensaje: "Requisición rechazada" };
  if (estatus === "borrador") return { mensaje: "La requisición sigue en borrador" };

  const ocsEn = (...lista: string[]) => ocs.filter((oc) => lista.includes(oc.estatus)).length;
  const pasos: Array<SiguientePaso & { puede: boolean }> = [];
  const agregar = (
    n: number,
    puede: boolean,
    mensaje: string,
    accion: NonNullable<SiguientePaso["accion"]>,
  ) => {
    if (n > 0) pasos.push({ puede, mensaje, accion });
  };

  const rechazadas = ocsEn("rechazada");
  agregar(
    rechazadas,
    permisos.gestionar,
    plural(rechazadas, "orden de compra rechazada", "órdenes de compra rechazadas"),
    { etiqueta: "Revisar rechazo", etapa: "comparativa" },
  );

  const porAutorizar = ocsEn("pendiente_autorizacion");
  agregar(
    porAutorizar,
    permisos.autorizar,
    plural(porAutorizar, "orden de compra por autorizar", "órdenes de compra por autorizar"),
    { etiqueta: "Revisar y autorizar", etapa: "comparativa" },
  );

  const sinCotizar = cuenta(estados, "sin_cotizar");
  agregar(
    sinCotizar,
    permisos.gestionar,
    plural(sinCotizar, "insumo sin cotizar", "insumos sin cotizar"),
    { etiqueta: "Solicitar cotización", etapa: "solicitudes", nuevaSolicitud: true },
  );

  // Una solicitud sin respuesta solo estorba si de ella depende algún insumo.
  if (cuenta(estados, "en_cotizacion") > 0) {
    const porEnviar = solicitudes.filter((sc) => sc.estatus === "borrador").length;
    agregar(
      porEnviar,
      permisos.gestionar,
      plural(porEnviar, "solicitud por enviar al proveedor", "solicitudes por enviar al proveedor"),
      { etiqueta: "Ver solicitudes", etapa: "solicitudes" },
    );
    const sinRespuesta = solicitudes.filter((sc) => sc.estatus === "enviada").length;
    agregar(
      sinRespuesta,
      permisos.gestionar,
      plural(sinRespuesta, "cotización sin respuesta", "cotizaciones sin respuesta"),
      { etiqueta: "Capturar respuesta", etapa: "solicitudes" },
    );
  }

  const borradores = ocsEn("borrador");
  agregar(
    borradores,
    permisos.crearOC,
    plural(
      borradores,
      "orden de compra por enviar a autorización",
      "órdenes de compra por enviar a autorización",
    ),
    { etiqueta: "Ver órdenes de compra", etapa: "ocs" },
  );

  // Los insumos de un borrador o un rechazo ya tienen su propio aviso arriba.
  if (borradores === 0 && rechazadas === 0) {
    const porAsignar = cuenta(estados, "cotizado");
    agregar(
      porAsignar,
      permisos.gestionar,
      plural(
        porAsignar,
        "insumo cotizado sin orden de compra",
        "insumos cotizados sin orden de compra",
      ),
      { etiqueta: "Comparar y asignar", etapa: "comparativa" },
    );
  }

  const autorizadas = ocsEn("autorizada");
  agregar(
    autorizadas,
    permisos.crearOC,
    plural(
      autorizadas,
      "orden de compra por enviar al proveedor",
      "órdenes de compra por enviar al proveedor",
    ),
    { etiqueta: "Ver órdenes de compra", etapa: "ocs" },
  );

  const porRecibir = ocs.filter(
    (oc) => ["enviada", "recibida_parcial"].includes(oc.estatus) && !oc.recepcion_completa,
  ).length;
  agregar(
    porRecibir,
    permisos.recibir,
    plural(
      porRecibir,
      "orden de compra con material por recibir",
      "órdenes de compra con material por recibir",
    ),
    { etiqueta: "Registrar recepción", etapa: "ocs" },
  );

  const porPagar = ocs.filter((oc) => OC_CON_PROVEEDOR.has(oc.estatus) && !estaPagada(oc)).length;
  agregar(
    porPagar,
    permisos.pagar,
    plural(porPagar, "orden de compra por pagar", "órdenes de compra por pagar"),
    { etiqueta: "Registrar pago", etapa: "ocs" },
  );

  const propio = pasos.find((p) => p.puede);
  if (propio) return { mensaje: propio.mensaje, accion: propio.accion };
  if (pasos.length > 0) return { mensaje: pasos[0].mensaje };
  return { mensaje: "Sin pendientes" };
}
