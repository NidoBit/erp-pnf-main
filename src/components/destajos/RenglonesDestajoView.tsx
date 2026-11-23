"use client";

import { useServerFn } from "@/lib/server-fn/client";
import { useQuery } from "@tanstack/react-query";
import { getDestajoPresupuesto } from "@/lib/api-client/destajos.functions";
import { RenglonesPresupuestoView } from "@/components/presupuesto/RenglonesPresupuestoView";

export function RenglonesDestajoView({ presupuestoDestajoId }: { presupuestoDestajoId: string }) {
  const fetchOne = useServerFn(getDestajoPresupuesto);
  const { data, isLoading } = useQuery({
    queryKey: ["destajo-presupuesto", presupuestoDestajoId],
    queryFn: () => fetchOne({ data: { id: presupuestoDestajoId } }),
  });

  return <RenglonesPresupuestoView renglones={data?.renglones ?? []} isLoading={isLoading} />;
}
