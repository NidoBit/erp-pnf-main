// Lectura mínima de un CFDI (factura electrónica del SAT). Funciona igual en el
// navegador y en el servidor: el servidor vuelve a validar lo que se subió.

export type DatosCfdi = {
  uuid: string;
  serieFolio: string | null;
  rfcEmisor: string;
  nombreEmisor: string | null;
  /** Antes de impuestos y ya con el descuento restado. */
  subtotal: number;
  total: number;
  moneda: string;
  /** PUE (una exhibición) o PPD (parcialidades o diferido). */
  metodoPago: string | null;
  conceptos: ConceptoCfdi[];
};

export type ConceptoCfdi = {
  descripcion: string;
  cantidad: number;
  unidad: string | null;
  valorUnitario: number;
  /** Antes de impuestos y ya con el descuento restado. */
  importe: number;
};

/** Complemento de pago (REP, CFDI tipo P) y las facturas que paga. */
export type DatosComplementoPago = {
  uuid: string;
  serieFolio: string | null;
  rfcEmisor: string;
  nombreEmisor: string | null;
  /** Fecha del último pago que ampara, AAAA-MM-DD. */
  fechaPago: string;
  documentos: {
    facturaUuid: string;
    parcialidad: number | null;
    importePagado: number;
    saldoInsoluto: number | null;
  }[];
};

const ENTIDADES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

function decodificar(valor: string) {
  return valor.replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (todo, dec, hex, nombre) => {
    if (nombre) return ENTIDADES[nombre] ?? todo;
    const codigo = dec ? parseInt(dec, 10) : parseInt(hex, 16);
    return codigo <= 0x10ffff ? String.fromCodePoint(codigo) : todo;
  });
}

/** Atributos de todas las etiquetas con ese nombre, sin importar su prefijo. */
function todos(xml: string, etiqueta: string): Record<string, string>[] {
  const etiquetas = new RegExp(
    `<(?:[\\w.-]+:)?${etiqueta}((?:\\s+[\\w:.-]+\\s*=\\s*(?:"[^"]*"|'[^']*'))*)\\s*/?>`,
    "g",
  );
  return Array.from(xml.matchAll(etiquetas), ([, texto]) => {
    const resultado: Record<string, string> = {};
    for (const m of texto.matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
      resultado[m[1]] = decodificar(m[2] ?? m[3] ?? "").trim();
    }
    return resultado;
  });
}

/** Contenido de la primera etiqueta con ese nombre (sin sus adendas ni lo que la rodea). */
function contenido(xml: string, etiqueta: string) {
  return (
    new RegExp(
      `<(?:[\\w.-]+:)?${etiqueta}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[\\w.-]+:)?${etiqueta}\\s*>`,
    ).exec(xml)?.[1] ?? ""
  );
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const redondear = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Número de un atributo; si falta o no es un importe válido devuelve null. */
function numero(valor: string | undefined) {
  const n = valor ? Number(valor) : NaN;
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** Lo que comparten todos los comprobantes: tipo, timbre y emisor. */
function leerComprobante(texto: string) {
  const xml = texto.replace(/<!--[\s\S]*?-->/g, "").replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, "");
  const comprobante = todos(xml, "Comprobante")[0];
  if (!comprobante) throw new Error("El XML no es una factura (CFDI)");
  return {
    xml,
    comprobante,
    /** Se llama después de revisar el tipo, para que ese mensaje salga primero. */
    identificar() {
      const uuid = todos(xml, "TimbreFiscalDigital")[0]?.UUID?.toLowerCase();
      if (!uuid || !UUID.test(uuid)) throw new Error("El XML no está timbrado por el SAT");
      const emisor = todos(xml, "Emisor")[0];
      if (!emisor?.Rfc) throw new Error("El XML está incompleto: falta el emisor");
      return {
        uuid,
        serieFolio: [comprobante.Serie, comprobante.Folio].filter(Boolean).join("-") || null,
        rfcEmisor: emisor.Rfc.toUpperCase(),
        nombreEmisor: emisor.Nombre || null,
      };
    },
  };
}

/** Devuelve los datos de la factura o lanza un mensaje para mostrar a la persona. */
export function leerCfdi(texto: string): DatosCfdi {
  const { xml, comprobante, identificar } = leerComprobante(texto);
  if (comprobante.TipoDeComprobante === "P") {
    throw new Error("Este XML es un complemento de pago, no la factura. Súbelo como complemento");
  }
  if (comprobante.TipoDeComprobante !== "I") {
    throw new Error("El XML no es una factura de ingreso (es otro tipo de comprobante)");
  }
  const identidad = identificar();
  const total = numero(comprobante.Total);
  if (total === null) throw new Error("El XML de la factura está incompleto");
  return {
    ...identidad,
    subtotal: redondear(
      Math.max(0, (numero(comprobante.SubTotal) ?? total) - (numero(comprobante.Descuento) ?? 0)),
    ),
    total,
    moneda: comprobante.Moneda || "MXN",
    metodoPago: comprobante.MetodoPago || null,
    conceptos: todos(contenido(xml, "Conceptos"), "Concepto").map((c) => ({
      descripcion: c.Descripcion || "Sin descripción",
      cantidad: numero(c.Cantidad) ?? 0,
      unidad: c.Unidad || c.ClaveUnidad || null,
      valorUnitario: numero(c.ValorUnitario) ?? 0,
      importe: redondear(Math.max(0, (numero(c.Importe) ?? 0) - (numero(c.Descuento) ?? 0))),
    })),
  };
}

/** Lee un complemento de pago (versiones 1.0 y 2.0) o lanza un mensaje para la persona. */
export function leerComplementoPago(texto: string): DatosComplementoPago {
  const { xml, comprobante, identificar } = leerComprobante(texto);
  if (comprobante.TipoDeComprobante !== "P") {
    throw new Error("El XML no es un complemento de pago (es otro tipo de comprobante)");
  }
  const identidad = identificar();
  const pagos = contenido(xml, "Pagos");
  const fechaPago = todos(pagos, "Pago")
    .map((p) => p.FechaPago?.slice(0, 10) ?? "")
    .sort()
    .at(-1);
  const documentos = todos(pagos, "DoctoRelacionado").map((d) => {
    const facturaUuid = d.IdDocumento?.toLowerCase() ?? "";
    const importePagado = numero(d.ImpPagado);
    if (!UUID.test(facturaUuid) || importePagado === null) {
      throw new Error("El complemento de pago está incompleto: falta la factura o el importe");
    }
    return {
      facturaUuid,
      parcialidad: numero(d.NumParcialidad),
      importePagado: redondear(importePagado),
      saldoInsoluto: numero(d.ImpSaldoInsoluto),
    };
  });
  if (!documentos.length || !fechaPago || !/^\d{4}-\d{2}-\d{2}$/.test(fechaPago)) {
    throw new Error("El complemento de pago no indica qué facturas paga");
  }
  return { ...identidad, fechaPago, documentos };
}
