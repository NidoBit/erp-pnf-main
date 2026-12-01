import { addDays, format } from "date-fns";
import type { TareaEstatus } from "@/lib/api-client/tareas.functions";
import { Constants } from "@/integrations/supabase/types";

export const prioridadesTarea = Constants.public.Enums.tarea_prioridad;

export const estatusTarea = {
  pendiente: "Pendiente",
  en_progreso: "En progreso",
  completada: "Completada",
  cancelada: "Cancelada",
} satisfies Record<TareaEstatus, string>;

export const abierta = (estatus: TareaEstatus) =>
  estatus === "pendiente" || estatus === "en_progreso";

export function vencimientoTarea(fecha: string | null, ahora = new Date()) {
  if (!fecha) return "Sin fecha";
  const hoy = format(ahora, "yyyy-MM-dd");
  if (fecha < hoy) return "Vencida";
  if (fecha === hoy) return "Vence hoy";
  if (fecha <= format(addDays(ahora, 3), "yyyy-MM-dd")) return "Próxima";
  return "Posterior";
}

export function fechaTarea(fecha: string | null) {
  return fecha
    ? new Date(fecha + "T12:00:00").toLocaleDateString("es-MX", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "Sin fecha";
}
