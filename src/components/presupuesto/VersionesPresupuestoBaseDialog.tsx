"use client";

import { useState } from "react";
import { useServerFn } from "@/lib/server-fn/client";
import { useQuery } from "@tanstack/react-query";
import {
  getVersionPresupuestoBase,
  type VersionPresupuestoBase,
} from "@/lib/api-client/presupuestos.functions";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { formatMXN } from "@/lib/format";
import { cn } from "@/lib/utils";
import { VigenteTable, type VigenteRow } from "./VigenteTable";

function origenLabel(v: VersionPresupuestoBase) {
  return v.ordenCambioNumero == null
    ? "Presupuesto original"
    : `Orden de cambio ${v.ordenCambioNumero}`;
}

export function VersionesPresupuestoBaseDialog({
  obraId,
  versiones,
  onClose,
}: {
  obraId: string;
  versiones: VersionPresupuestoBase[];
  onClose: () => void;
}) {
  const ultima = versiones.length - 1;
  // Por defecto se abre la versión inmediata anterior a la vigente.
  const [seleccion, setSeleccion] = useState(Math.max(0, ultima - 1));
  const elegida = versiones[seleccion];

  const fetchVersion = useServerFn(getVersionPresupuestoBase);
  const versionQ = useQuery({
    queryKey: ["presupuesto-base-version", obraId, seleccion],
    queryFn: () => fetchVersion({ data: { obraId, version: seleccion } }),
    enabled: versiones.length > 0,
  });

  const ordenadas = [...versiones].reverse();

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex !h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-6xl flex-col gap-3 !overflow-hidden">
        <DialogHeader className="shrink-0">
          <DialogTitle className="pr-10">Versiones del presupuesto base</DialogTitle>
          <DialogDescription>
            Cada orden de cambio autorizada genera una versión nueva del presupuesto base.
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-h-0 flex-1 flex-col gap-3 md:flex-row">
          <nav
            aria-label="Versiones"
            className="shrink-0 overflow-y-auto md:w-72 max-h-48 md:max-h-none"
          >
            <ul className="space-y-1">
              {ordenadas.map((v) => (
                <li key={v.version}>
                  <button
                    type="button"
                    onClick={() => setSeleccion(v.version)}
                    aria-current={v.version === seleccion ? "true" : undefined}
                    className={cn(
                      "w-full rounded-md border p-2.5 text-left text-sm transition-colors hover:bg-accent/50",
                      v.version === seleccion ? "border-primary bg-primary/5" : "border-border",
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-medium">Versión {v.version}</span>
                      {v.version === ultima && <Badge className="h-4 px-1 text-xs">Vigente</Badge>}
                      <span className="ml-auto tabular-nums">{formatMXN(v.montoTotal)}</span>
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                      <span className="truncate">{origenLabel(v)}</span>
                      {v.version > 0 && (
                        <span
                          className={cn(
                            "ml-auto tabular-nums",
                            v.delta < 0 && "text-destructive",
                          )}
                        >
                          Δ {formatMXN(v.delta)}
                        </span>
                      )}
                    </div>
                    {v.autorizadoAt && (
                      <div className="mt-0.5 text-xs text-muted-foreground">
                        {new Date(v.autorizadoAt).toLocaleDateString("es-MX")}
                        {v.autorizadoPor ? ` · ${v.autorizadoPor}` : ""}
                      </div>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          <section className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
            {elegida && (
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium">
                    Versión {elegida.version} · {origenLabel(elegida)}
                  </p>
                  {elegida.ordenCambioNumero != null && (
                    <p className="text-sm text-muted-foreground">{elegida.nombre}</p>
                  )}
                  {elegida.descripcion && (
                    <p className="text-xs text-muted-foreground mt-0.5">{elegida.descripcion}</p>
                  )}
                </div>
                <p className="text-base font-semibold tabular-nums">
                  {formatMXN(elegida.montoTotal)}
                </p>
              </div>
            )}
            {versionQ.isLoading ? (
              <p className="text-sm text-muted-foreground">Cargando renglones…</p>
            ) : (
              <VigenteTable llenar rows={(versionQ.data?.vigente ?? []) as VigenteRow[]} />
            )}
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}
