/** Fotos de perfil: bucket público, ruta <company_id>/<user_id>/<uuid>.<ext>. */
export const bucketAvatares = "avatares";
export const maxAvatar = 2 * 1024 * 1024;
export const tiposAvatar = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
} as const;

export function inicialesAvatar(nombre: string | null | undefined): string {
  const partes = (nombre ?? "").trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return "?";
  return partes
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
}

/** Ruta del bucket → URL pública. Las rutas nuevas llevan un uuid, así no hay caché obsoleta. */
export function urlAvatar(path: string | null | undefined): string | undefined {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!path || !base) return undefined;
  const ruta = path.split("/").map(encodeURIComponent).join("/");
  return `${base.replace(/\/$/, "")}/storage/v1/object/public/${bucketAvatares}/${ruta}`;
}
