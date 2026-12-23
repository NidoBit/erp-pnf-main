import { describe, expect, it } from "vitest";
import { nombreArchivoSolicitud } from "../../src/lib/pdf/solicitud-cotizacion-pdf";

describe("nombre del PDF de solicitud de cotización", () => {
  it.each([
    ["Aceros del Bajío", "SC-2026-010 - Aceros del Bajío.pdf"],
    ["Materiales S.A. de C.V.", "SC-2026-010 - Materiales S.A. de C.V.pdf"],
    ['Tubos 1/2" / Conexiones: Norte', "SC-2026-010 - Tubos 1 2 Conexiones Norte.pdf"],
    [null, "SC-2026-010.pdf"],
  ])("%s", (proveedor, esperado) => {
    expect(nombreArchivoSolicitud("SC-2026-010", proveedor)).toBe(esperado);
  });
});
