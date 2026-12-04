"use client";

import { useEffect, useId, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  acceptArchivosTarea,
  archivoTareaPermitido,
  extensionArchivoTarea,
  maxAdjuntoTarea,
  tamanoArchivo,
} from "@/lib/tareas";

export function SelectorArchivosTarea({
  archivos,
  onCambio,
  disabled,
}: {
  archivos: File[];
  onCambio: (archivos: File[]) => void;
  disabled?: boolean;
}) {
  const inputId = useId();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!archivos.length) setError(null);
  }, [archivos.length]);

  function agregar(lista: FileList | null) {
    const elegidos = Array.from(lista ?? []);
    if (!elegidos.length) return;
    const rechazados = elegidos.filter(
      (archivo) =>
        !archivoTareaPermitido(archivo) ||
        !extensionArchivoTarea(archivo) ||
        archivo.size > maxAdjuntoTarea,
    );
    setError(
      rechazados.length
        ? `No se agregaron ${rechazados.map((a) => a.name).join(", ")}. Solo Excel, Word, PowerPoint, PDF, XML e imágenes de hasta 25 MB.`
        : null,
    );
    const validos = elegidos.filter(
      (archivo) =>
        archivoTareaPermitido(archivo) &&
        extensionArchivoTarea(archivo) &&
        archivo.size <= maxAdjuntoTarea,
    );
    onCambio([
      ...archivos,
      ...validos.filter(
        (archivo) => !archivos.some((a) => a.name === archivo.name && a.size === archivo.size),
      ),
    ]);
  }

  return (
    <div>
      <Label htmlFor={inputId}>Archivos adjuntos</Label>
      <Input
        id={inputId}
        type="file"
        multiple
        accept={acceptArchivosTarea}
        disabled={disabled}
        onChange={(e) => {
          agregar(e.target.files);
          e.target.value = "";
        }}
      />
      <p className="mt-1 text-xs text-muted-foreground">
        Excel, Word, PowerPoint, PDF, XML e imágenes · hasta 25 MB por archivo.
      </p>
      {error && (
        <p role="alert" className="mt-1 text-sm text-destructive">
          {error}
        </p>
      )}
      {archivos.length > 0 && (
        <ul className="mt-2 space-y-1">
          {archivos.map((archivo) => (
            <li
              key={`${archivo.name}-${archivo.size}`}
              className="flex items-center justify-between gap-2 rounded-md border px-2 py-1 text-sm"
            >
              <span className="truncate" title={archivo.name}>
                {archivo.name}
              </span>
              <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                {tamanoArchivo(archivo.size)}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Quitar ${archivo.name}`}
                  disabled={disabled}
                  onClick={() => onCambio(archivos.filter((a) => a !== archivo))}
                >
                  <X className="size-4" />
                </Button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
