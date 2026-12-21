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

export const frecuenciasTarea = ["diaria", "semanal", "mensual"] as const;
export type FrecuenciaTarea = (typeof frecuenciasTarea)[number];
export const etiquetasFrecuenciaTarea: Record<FrecuenciaTarea, string> = {
  diaria: "Diaria",
  semanal: "Semanal",
  mensual: "Mensual",
};

/** Días del mes para una tarea mensual. */
export const diasMesTarea = Array.from({ length: 31 }, (_, i) => i + 1);

export function etiquetaRecurrencia(
  frecuencia: string | null | undefined,
  dia: number | null | undefined,
  hora: string | null | undefined,
) {
  if (!hora) return null;
  const a = `a las ${hora.slice(0, 5)}`;
  if (frecuencia === "diaria") return `Todos los días ${a}`;
  if (dia === null || dia === undefined) return null;
  if (frecuencia === "mensual") return `El día ${dia} de cada mes ${a}`;
  const nombreDia = diasSemanaTarea.find((d) => d.value === dia)?.label;
  if (!nombreDia) return null;
  return `Cada ${nombreDia} ${a}`;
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

/**
 * Tipos de archivo que quien crea la tarea puede exigir como evidencia. Cubren
 * todas las extensiones aceptadas y deben coincidir con
 * `tarea_extensiones_evidencia` en la base de datos.
 */
export const tiposEvidenciaTarea = [
  { id: "excel", label: "Excel", extensiones: [".xls", ".xlsx", ".xlsm", ".xlsb"] },
  { id: "word", label: "Word", extensiones: [".doc", ".docx"] },
  { id: "powerpoint", label: "PowerPoint", extensiones: [".ppt", ".pptx"] },
  { id: "pdf", label: "PDF", extensiones: [".pdf"] },
  { id: "xml", label: "XML", extensiones: [".xml"] },
  {
    id: "imagen",
    label: "Imagen",
    extensiones: [".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp", ".svg"],
  },
] as const satisfies readonly {
  id: string;
  label: string;
  extensiones: readonly (typeof extensionesArchivoTarea)[number][];
}[];
export type TipoEvidenciaTarea = (typeof tiposEvidenciaTarea)[number]["id"];
export const idsTiposEvidenciaTarea = tiposEvidenciaTarea.map((t) => t.id) as [
  TipoEvidenciaTarea,
  ...TipoEvidenciaTarea[],
];

/** Tipo de evidencia al que pertenece un archivo, según su extensión. */
export function tipoEvidenciaDeArchivo(nombre: string): TipoEvidenciaTarea | null {
  const extension = extensionArchivoTarea({ name: nombre, type: "" });
  return (
    tiposEvidenciaTarea.find((t) => (t.extensiones as readonly string[]).includes(extension ?? ""))
      ?.id ?? null
  );
}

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
  en_validacion: "En validación",
  completada: "Completada",
  cerrada: "Cerrada",
  cancelada: "Cancelada",
} satisfies Record<TareaEstatus, string>;

export const selloEstatus = {
  pendiente: "bg-slate-100 text-slate-800",
  en_progreso: "bg-blue-100 text-blue-800",
  en_validacion: "bg-amber-100 text-amber-900",
  completada: "bg-green-100 text-green-800",
  cerrada: "bg-emerald-100 text-emerald-900",
  cancelada: "bg-rose-100 text-rose-800",
} satisfies Record<TareaEstatus, string>;

export const abierta = (estatus: TareaEstatus) =>
  estatus === "pendiente" || estatus === "en_progreso";

/**
 * Tarea terminada con éxito: completada directamente o, si exigía documentos,
 * aprobada y cerrada por quien la creó.
 */
export const hecha = (estatus: TareaEstatus) => estatus === "completada" || estatus === "cerrada";

/**
 * Subtareas que todavía impiden terminar la tarea principal. Una subtarea
 * cancelada no la detiene. Debe coincidir con `tarea_cambiar_estatus`.
 */
export const subtareasSinTerminar = (subtareas: readonly { estatus: TareaEstatus }[]) =>
  subtareas.filter((s) => !hecha(s.estatus) && s.estatus !== "cancelada").length;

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
/**
 * Fecha límite con la que nace una tarea o subtarea: el mismo día a las 12:00.
 * Si ya pasó el mediodía, el día siguiente a las 12:00 (al crear, la fecha
 * debe ser futura). Formato de <input type="datetime-local">.
 */
export function fechaPorDefectoTarea(ahora = new Date()) {
  const mediodia = new Date(ahora);
  mediodia.setHours(12, 0, 0, 0);
  if (mediodia <= ahora) mediodia.setDate(mediodia.getDate() + 1);
  return format(mediodia, "yyyy-MM-dd'T'HH:mm");
}

export function valorFechaHora(fecha: string | null) {
  if (!fecha) return "";
  const valor = new Date(fecha);
  if (Number.isNaN(valor.getTime())) return "";
  return format(valor, "yyyy-MM-dd'T'HH:mm");
}
