import { describe, expect, it } from "vitest";
import {
  archivoTareaPermitido,
  extensionArchivoTarea,
  tamanoArchivo,
  valorFechaHora,
  vencimientoTarea,
} from "../../src/lib/tareas";

describe("vencimientos por día de calendario", () => {
  const en = (mes: number, dia: number, hora: number, minuto = 0) =>
    new Date(2026, mes - 1, dia, hora, minuto).toISOString();
  const noche = en(11, 30, 22, 0);
  it.each([
    [null, "Sin fecha"],
    [en(11, 29, 12), "Vencida"],
    [en(11, 30, 23), "Vence hoy"],
    [en(12, 3, 12), "Próxima"],
    [en(12, 4, 12), "Posterior"],
  ] as const)("%s se clasifica como %s", (fecha, esperado) => {
    expect(vencimientoTarea(fecha, new Date(noche))).toBe(esperado);
  });
});

describe("archivos permitidos en tareas", () => {
  it.each([
    ["presupuesto.xlsx", ""],
    ["contrato.DOCX", "application/octet-stream"],
    ["presentacion.pptx", "application/vnd.ms-powerpoint"],
    ["plano.pdf", "application/pdf"],
    ["cfdi.xml", "text/xml"],
    ["foto.jpg", "image/jpeg"],
    ["captura", "image/png"],
  ])("%s se acepta", (name, type) => {
    expect(archivoTareaPermitido({ name, type })).toBe(true);
  });

  it.each([
    ["instalador.exe", "application/x-msdownload"],
    ["notas.txt", "text/plain"],
    ["respaldo.zip", "application/zip"],
    ["foto.heic", "image/heic"],
    ["sin_extension", "application/pdf"],
  ])("%s se rechaza", (name, type) => {
    expect(archivoTareaPermitido({ name, type })).toBe(false);
  });
});

describe("fecha y hora del selector", () => {
  it("prepara el valor local de datetime-local", () => {
    const valor = new Date(2026, 11, 3, 10, 30);
    expect(valorFechaHora(valor.toISOString())).toBe("2026-12-03T10:30");
  });
  it("ignora fechas inválidas", () => {
    expect(valorFechaHora("no-es-fecha")).toBe("");
    expect(valorFechaHora(null)).toBe("");
  });
});

describe("extensión del adjunto", () => {
  it("respeta la extensión del nombre", () => {
    expect(extensionArchivoTarea({ name: "Acta.PDF", type: "" })).toBe(".pdf");
  });
  it("deduce imágenes sin extensión", () => {
    expect(extensionArchivoTarea({ name: "captura", type: "image/png" })).toBe(".png");
  });
  it("no inventa extensiones", () => {
    expect(extensionArchivoTarea({ name: "respaldo", type: "application/pdf" })).toBeNull();
  });
});

describe("tamaño legible", () => {
  it.each([
    [512, "512 B"],
    [2048, "2 KB"],
    [3 * 1024 * 1024, "3.0 MB"],
  ])("%s bytes se muestran como %s", (bytes, texto) => {
    expect(tamanoArchivo(bytes)).toBe(texto);
  });
});
