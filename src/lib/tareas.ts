import { differenceInCalendarDays, format } from "date-fns";
import type { TareaEstatus } from "@/lib/api-client/tareas.functions";
import { Constants } from "@/integrations/supabase/types";

export const prioridadesTarea = Constants.public.Enums.tarea_prioridad;

export const diasSemanaTarea = [
  { value: 1, label: "Lunes" },
  { value: 2, label: "Martes" },
  { value: 3, label: "Miércoles" },
  { value: 4, label: "Jueves" },
  { value: 5, label: "Viernes" },
  { value: 6, label: "Sábado" },
  { value: 0, label: "Domingo" },
] as const;

export function etiquetaRecurrencia(
  dia: number | null | undefined,
  hora: string | null | undefined,
) {
  if (dia === null || dia === undefined || !hora) return null;
  const nombreDia = diasSemanaTarea.find((d) => d.value === dia)?.label;
  if (!nombreDia) return null;
  return `Cada ${nombreDia} a las ${hora.slice(0, 5)}`;
}

/** Formatos que se pueden adjuntar a una tarea. */
export const extensionesArchivoTarea = [
  ".xls",
  ".xlsx",
  ".xlsm",
  ".xlsb",
  ".doc",
  ".docx",
  ".ppt",
  ".pptx",
  ".pdf",
  ".xml",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".gif",
  ".bmp",
  ".svg",
] as const;

export const acceptArchivosTarea = extensionesArchivoTarea.join(",");

export const bucketAdjuntosTarea = "tareas-adjuntos";

export const maxAdjuntoTarea = 25 * 1024 * 1024;

export function archivoTareaPermitido({ name, type }: { name: string; type: string }) {
  const extension = extensionArchivoTarea({ name, type });
  return extension !== null && (extensionesArchivoTarea as readonly string[]).includes(extension);
}

const extensionPorMime: Record<string, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/bmp": ".bmp",
  "image/svg+xml": ".svg",
};

/** Extensión en minúsculas, o `null` si el archivo no declara una reconocible. */
export function extensionArchivoTarea({ name, type }: { name: string; type: string }) {
  const punto = name.lastIndexOf(".");
  if (punto >= 0) return name.slice(punto).toLowerCase();
  return extensionPorMime[type] ?? null;
}

export function tamanoArchivo(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export const estatusTarea = {
  pendiente: "Pendiente",
  en_progreso: "En progreso",
  completada: "Completada",
  cancelada: "Cancelada",
} satisfies Record<TareaEstatus, string>;

export const selloEstatus = {
  pendiente: "bg-slate-100 text-slate-800",
  en_progreso: "bg-blue-100 text-blue-800",
  completada: "bg-green-100 text-green-800",
  cancelada: "bg-rose-100 text-rose-800",
} satisfies Record<TareaEstatus, string>;

export const abierta = (estatus: TareaEstatus) =>
  estatus === "pendiente" || estatus === "en_progreso";

export function vencimientoTarea(fecha: string | null, ahora = new Date()) {
  if (!fecha) return "Sin fecha";
  const limite = new Date(fecha);
  if (Number.isNaN(limite.getTime())) return "Sin fecha";
  if (limite.getTime() < ahora.getTime()) return "Vencida";
  const dias = differenceInCalendarDays(limite, ahora);
  if (dias === 0) return "Vence hoy";
  if (dias <= 3) return "Próxima";
  return "Posterior";
}

export function fechaTarea(fecha: string | null) {
  if (!fecha) return "Sin fecha";
  const valor = new Date(fecha);
  if (Number.isNaN(valor.getTime())) return "Sin fecha";
  return valor.toLocaleString("es-MX", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Valor compatible con `<input type="datetime-local">` en la hora local del usuario. */
export function valorFechaHora(fecha: string | null) {
  if (!fecha) return "";
  const valor = new Date(fecha);
  if (Number.isNaN(valor.getTime())) return "";
  return format(valor, "yyyy-MM-dd'T'HH:mm");
}
