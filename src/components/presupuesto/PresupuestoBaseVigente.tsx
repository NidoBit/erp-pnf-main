"use client";

import { useState } from "react";
import { useServerFn } from "@/lib/server-fn/client";
import { useQuery } from "@tanstack/react-query";
import {
  getVersionPresupuestoBase,
  getVersionesPresupuestoBase,
} from "@/lib/api-client/presupuestos.functions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FileText, History } from "lucide-react";
import { formatMXN } from "@/lib/format";
import { VigenteTable, type VigenteRow } from "./VigenteTable";
import { VersionesPresupuestoBaseDialog } from "./VersionesPresupuestoBaseDialog";

/**
 * Presupuesto base vigente: el base original con todas las órdenes de cambio
 * autorizadas aplicadas. Cada orden autorizada genera una versión nueva.
 */
export function PresupuestoBaseVigente({
  obraId,
  onVerOriginal,
}: {
  obraId: string;
  onVerOriginal: () => void;
}) {
  const [verVersiones, setVerVersiones] = useState(false);

  const fetchVersiones = useServerFn(getVersionesPresupuestoBase);
  const versionesQ = useQuery({
    queryKey: ["presupuesto-base-versiones", obraId],
    queryFn: () => fetchVersiones({ data: { obraId } }),
  });

  const fetchVersion = useServerFn(getVersionPresupuestoBase);
  const actualQ = useQuery({
    queryKey: ["presupuesto-base-version", obraId, "actual"],
    queryFn: () => fetchVersion({ data: { obraId } }),
  });

  const versiones = versionesQ.data?.versiones ?? [];
  const actual = versiones[versiones.length - 1];
  const anteriores = Math.max(0, versiones.length - 1);

  const origen = !actual
    ? null
    : actual.ordenCambioNumero == null
      ? "Presupuesto original"
      : `Resultado de la orden de cambio ${actual.ordenCambioNumero}`;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg border border-border bg-card px-3 py-2">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          {actual ? (
            <>
              <Badge variant="outline">Versión {actual.version}</Badge>
              <span className="font-medium">{origen}</span>
              {actual.autorizadoAt && (
                <span className="text-muted-foreground">
                  · vigente desde {new Date(actual.autorizadoAt).toLocaleDateString("es-MX")}
                </span>
              )}
            </>
          ) : (
            <span className="text-muted-foreground">Cargando…</span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setVerVersiones(true)}
            disabled={anteriores === 0}
            title={anteriores === 0 ? "Aún no hay versiones anteriores" : undefined}
          >
            <History className="size-4 mr-1" />
            Versiones anteriores{anteriores > 0 ? ` (${anteriores})` : ""}
          </Button>
          <Button size="sm" variant="ghost" onClick={onVerOriginal}>
            <FileText className="size-4 mr-1" /> Ver original
          </Button>
        </div>
      </div>

      {actualQ.isLoading ? (
        <p className="text-sm text-muted-foreground">Cargando renglones…</p>
      ) : (
        <VigenteTable rows={(actualQ.data?.vigente ?? []) as VigenteRow[]} />
      )}

      {verVersiones && (
        <VersionesPresupuestoBaseDialog
          obraId={obraId}
          versiones={versiones}
          onClose={() => setVerVersiones(false)}
        />
      )}
    </div>
  );
}
