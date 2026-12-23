import { describe, expect, it } from "vitest";
import { leerCfdi, leerComplementoPago } from "../../src/lib/cfdi";
import {
  cxpRequiereFactura,
  estadoComplemento,
  estadoFacturacion,
  facturadoPorInsumo,
  facturasCubren,
  sugerirInsumo,
  totalFacturado,
} from "../../src/lib/facturas-pago";

const UUID = "6F0A1B2C-1111-4222-8333-ABCDEF012345";
const cfdi = ({ tipo = "I", timbre = true, total = "1160.00" } = {}) =>
  `\uFEFF<?xml version="1.0" encoding="UTF-8"?>
<!-- <cfdi:Comprobante TipoDeComprobante="E" Total="1"> -->
<cfdi:Comprobante xmlns:cfdi="http://www.sat.gob.mx/cfd/4" Version="4.0" Serie="A" Folio="123"
  SubTotal="1050.00" Descuento="50.00" MetodoPago="PPD" Total="${total}" Moneda="MXN" TipoDeComprobante="${tipo}">
  <cfdi:Emisor Rfc="aaa010101aaa" Nombre="ACEROS &amp; PERFILES &quot;NORTE&quot;" RegimenFiscal="601"/>
  <cfdi:Receptor Rfc="BBB010101BBB" Nombre="NARANJA"/>
  <cfdi:Conceptos>
    <cfdi:Concepto ClaveProdServ="30111601" Cantidad="10" ClaveUnidad="XBG" Unidad="Bulto" Descripcion="Cemento gris 50 kg" ValorUnitario="85.00" Importe="850.00" Descuento="50.00" ObjetoImp="02">
      <cfdi:Impuestos><cfdi:Traslados><cfdi:Traslado Base="800" Importe="128"/></cfdi:Traslados></cfdi:Impuestos>
    </cfdi:Concepto>
    <cfdi:Concepto Cantidad="1" ClaveUnidad="E48" Descripcion="Flete" ValorUnitario="200" Importe="200" ObjetoImp="02"/>
  </cfdi:Conceptos>
  <cfdi:Complemento>${timbre ? `<tfd:TimbreFiscalDigital Version="1.1" UUID='${UUID}' />` : ""}</cfdi:Complemento>
  <cfdi:Addenda><Concepto Descripcion="No es un concepto fiscal" Importe="9"/></cfdi:Addenda>
</cfdi:Comprobante>`;

describe("leerCfdi", () => {
  it("lee los datos de una factura timbrada", () => {
    expect(leerCfdi(cfdi())).toEqual({
      uuid: UUID.toLowerCase(),
      serieFolio: "A-123",
      rfcEmisor: "AAA010101AAA",
      nombreEmisor: 'ACEROS & PERFILES "NORTE"',
      subtotal: 1000,
      total: 1160,
      moneda: "MXN",
      metodoPago: "PPD",
      conceptos: [
        {
          descripcion: "Cemento gris 50 kg",
          cantidad: 10,
          unidad: "Bulto",
          valorUnitario: 85,
          importe: 800,
        },
        { descripcion: "Flete", cantidad: 1, unidad: "E48", valorUnitario: 200, importe: 200 },
      ],
    });
  });

  it("rechaza lo que no es una factura", () => {
    expect(() => leerCfdi("<nota><total>1</total></nota>")).toThrow("no es una factura");
    expect(() => leerCfdi("hola")).toThrow("no es una factura");
    expect(() => leerCfdi(cfdi({ tipo: "E" }))).toThrow("otro tipo de comprobante");
    expect(() => leerCfdi(cfdi({ tipo: "P" }))).toThrow("complemento de pago");
    expect(() => leerCfdi(cfdi({ timbre: false }))).toThrow("timbrado");
    expect(() => leerCfdi(cfdi({ total: "abc" }))).toThrow("incompleto");
  });
});

describe("reglas de facturas por pago", () => {
  it("solo exige factura a las CxP que se liquidan contra factura", () => {
    expect(cxpRequiereFactura("subcontrato_estimacion")).toBe(true);
    expect(cxpRequiereFactura("renta_periodo")).toBe(true);
    expect(cxpRequiereFactura("gasto_obra_factura")).toBe(true);
    expect(cxpRequiereFactura("gasto_obra_nota")).toBe(false);
    expect(cxpRequiereFactura("destajo_estimacion")).toBe(false);
    expect(cxpRequiereFactura("caja_chica_fondo")).toBe(false);
  });

  it("cuenta una sola vez la factura repetida entre pagos parciales", () => {
    expect(
      totalFacturado([
        { uuid_fiscal: "a", total: "100.10" },
        { uuid_fiscal: "a", total: 100.1 },
        { uuid_fiscal: "b", total: 50 },
      ]),
    ).toBe(150.1);
  });

  it("no pide otra factura si las anteriores cubren lo pagado", () => {
    expect(facturasCubren(1000, 1000.5)).toBe(true);
    expect(facturasCubren(1000, 1002)).toBe(false);
    expect(facturasCubren(0, 0.5)).toBe(false);
  });
});

const FACTURA_1 = "AAAAAAAA-1111-4222-8333-ABCDEF012345";
const FACTURA_2 = "BBBBBBBB-1111-4222-8333-ABCDEF012345";
const rep = ({ documentos = true, version = "20" } = {}) => `<?xml version="1.0"?>
<cfdi:Comprobante Serie="P" Folio="9" SubTotal="0" Total="0" Moneda="XXX" TipoDeComprobante="P">
  <cfdi:Emisor Rfc="AAA010101AAA" Nombre="ACEROS"/>
  <cfdi:Conceptos><cfdi:Concepto Cantidad="1" Descripcion="Pago" ValorUnitario="0" Importe="0"/></cfdi:Conceptos>
  <cfdi:Complemento>
    <pago${version}:Pagos Version="2.0">
      <pago${version}:Totales MontoTotalPagos="700.00"/>
      <pago${version}:Pago FechaPago="2026-12-20T12:00:00" FormaDePagoP="03" MonedaP="MXN" Monto="700.00">
        ${
          documentos
            ? `<pago${version}:DoctoRelacionado IdDocumento="${FACTURA_1}" MonedaDR="MXN" NumParcialidad="1" ImpSaldoAnt="1160.00" ImpPagado="500.00" ImpSaldoInsoluto="660.00"/>
        <pago${version}:DoctoRelacionado IdDocumento="${FACTURA_2}" MonedaDR="MXN" NumParcialidad="2" ImpSaldoAnt="200.00" ImpPagado="200.00" ImpSaldoInsoluto="0.00"/>`
            : ""
        }
      </pago${version}:Pago>
    </pago${version}:Pagos>
    <tfd:TimbreFiscalDigital UUID="${UUID}"/>
  </cfdi:Complemento>
</cfdi:Comprobante>`;

describe("leerComplementoPago", () => {
  it.each(["10", "20"])("lee las facturas que paga (versión %s)", (version) => {
    expect(leerComplementoPago(rep({ version }))).toEqual({
      uuid: UUID.toLowerCase(),
      serieFolio: "P-9",
      rfcEmisor: "AAA010101AAA",
      nombreEmisor: "ACEROS",
      fechaPago: "2026-12-20",
      documentos: [
        {
          facturaUuid: FACTURA_1.toLowerCase(),
          parcialidad: 1,
          importePagado: 500,
          saldoInsoluto: 660,
        },
        {
          facturaUuid: FACTURA_2.toLowerCase(),
          parcialidad: 2,
          importePagado: 200,
          saldoInsoluto: 0,
        },
      ],
    });
  });

  it("rechaza facturas y complementos sin facturas relacionadas", () => {
    expect(() => leerComplementoPago(cfdi())).toThrow("no es un complemento de pago");
    expect(() => leerComplementoPago(rep({ documentos: false }))).toThrow("qué facturas paga");
  });
});

describe("facturas partidas de una orden", () => {
  const items = [
    { insumoId: "cemento", nombre: "Cemento Gris", cantidad: 10, precio: 80 },
    { insumoId: "varilla", nombre: "Varilla 3/8", cantidad: 5, precio: 150 },
    { insumoId: "arena", nombre: "Arena", cantidad: 5, precio: 150 },
  ];

  it("reconoce el insumo por nombre o por cantidad y precio únicos", () => {
    const concepto = (descripcion: string, cantidad = 1, valorUnitario = 1) =>
      sugerirInsumo({ descripcion, cantidad, valorUnitario }, items);
    expect(concepto("CEMENTO GRIS CPC 30R 50 KG")).toBe("cemento");
    expect(concepto("Várilla corrugada 3/8")).toBe("varilla");
    expect(concepto("CPC 30R saco", 10, 80)).toBe("cemento");
    // Varilla y arena tienen la misma cantidad y precio: no se adivina.
    expect(concepto("Material", 5, 150)).toBeNull();
    expect(concepto("Flete")).toBeNull();
  });

  it("suma lo facturado de cada insumo entre varias facturas", () => {
    const total = facturadoPorInsumo([
      { insumo_id: "cemento", importe: 300 },
      { insumo_id: "cemento", importe: "500.00" },
      { insumo_id: null, importe: 200 },
    ]);
    expect([...total]).toEqual([["cemento", 800]]);
  });

  it("distingue orden sin factura, parcial y facturada", () => {
    expect(estadoFacturacion(0, 1000)).toBe("sin_factura");
    expect(estadoFacturacion(600, 1000)).toBe("parcial");
    expect(estadoFacturacion(999.5, 1000)).toBe("completa");
  });

  it("pide complemento solo a las facturas PPD, hasta cubrir su total", () => {
    const ppd = { metodo_pago: "PPD", total: 1160 };
    expect(estadoComplemento({ metodo_pago: "PUE", total: 1160 }, [])).toBe("no_requiere");
    expect(estadoComplemento(ppd, [])).toBe("falta");
    expect(estadoComplemento(ppd, [{ importe: 500 }])).toBe("parcial");
    expect(estadoComplemento(ppd, [{ importe: 500 }, { importe: 660 }])).toBe("completo");
  });
});
