import { createElement, createRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { DocumentoUploaderView } from "@/components/DocumentoUploaderView";
import { RenglonesPresupuestoView } from "@/components/presupuesto/RenglonesPresupuestoView";

describe("vistas compartidas", () => {
  it("mantiene los documentos de solo lectura sin controles de edición", () => {
    const html = renderToStaticMarkup(
      createElement(DocumentoUploaderView, {
        titulo: "Contrato",
        url: "ruta.pdf",
        vencimiento: null,
        canEdit: false,
        conVencimiento: false,
        estado: "ok",
        fileRef: createRef<HTMLInputElement>(),
        pendingVenc: "",
        saving: false,
        deleting: false,
        accept: ".pdf,image/*",
        fileLabel: "Archivo (PDF/Imagen)",
        onDownload: vi.fn(),
        onDelete: vi.fn(),
        onSubmit: vi.fn(),
        onFileChange: vi.fn(),
        onDateChange: vi.fn(),
      }),
    );
    expect(html).toContain("Descargar");
    expect(html).not.toContain("Eliminar");
    expect(html).not.toContain('type="file"');
  });

  it("presenta el total de los renglones de presupuesto", () => {
    const html = renderToStaticMarkup(
      createElement(RenglonesPresupuestoView, {
        isLoading: false,
        renglones: [
          { clave: "1", concepto: "Grupo" },
          { clave: "1.1", concepto: "Material", unidad: "pza", cantidad: 2, precio_unitario: 50 },
        ],
      }),
    );
    expect(html).toContain("Material");
    expect(html).toContain("$100.00");
  });
});
