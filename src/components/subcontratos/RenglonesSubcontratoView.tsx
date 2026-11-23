"use client";

import { useServerFn } from "@/lib/server-fn/client";
import { useQuery } from "@tanstack/react-query";
import { getSubcontratoPresupuesto } from "@/lib/api-client/subcontratos.functions";
import { RenglonesPresupuestoView } from "@/components/presupuesto/RenglonesPresupuestoView";

export function RenglonesSubcontratoView({
  presupuestoSubcontratoId,
}: {
  presupuestoSubcontratoId: string;
}) {
  const fetchOne = useServerFn(getSubcontratoPresupuesto);
  const { data, isLoading } = useQuery({
    queryKey: ["subcontrato-presupuesto", presupuestoSubcontratoId],
    queryFn: () => fetchOne({ data: { id: presupuestoSubcontratoId } }),
  });

  return <RenglonesPresupuestoView renglones={data?.renglones ?? []} isLoading={isLoading} />;
}
