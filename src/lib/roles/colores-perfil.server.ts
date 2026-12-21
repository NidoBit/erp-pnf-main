import type { ServerFnContext } from "@/lib/server-fn";
import { roleColor } from "@/lib/roles/colors";

/** Si alguien tiene varios roles en la empresa, manda el de mayor jerarquía. */
const prioridad = ["director", "supervisor", "administrativo", "residente", "auxiliar"];
const orden = (role: string) => {
  const i = prioridad.indexOf(role);
  return i < 0 ? prioridad.length : i;
};

/**
 * Colores de avatar por persona, los mismos que el equipo del dashboard de obra:
 * el color del rol personalizado asignado o, si no tiene, el color base del rol.
 * `enObra(userId, obraId)` usa el rol de esa persona en el equipo de la obra;
 * `general(userId)` usa su rol en la empresa.
 */
export async function coloresPerfil(
  supabase: ServerFnContext["supabase"],
  userIds: string[],
  obraIds: string[] = [],
) {
  const ids = [...new Set(userIds.filter(Boolean))];
  const obras = [...new Set(obraIds.filter(Boolean))];
  const [asignaciones, rolesEmpresa, equipos] = await Promise.all([
    ids.length
      ? supabase.from("user_roles").select("user_id, role, custom_role_id").in("user_id", ids)
      : Promise.resolve({ data: [], error: null }),
    ids.length
      ? supabase.from("company_roles").select("id, color")
      : Promise.resolve({ data: [], error: null }),
    ids.length && obras.length
      ? supabase
          .from("obra_team")
          .select("obra_id, user_id, role")
          .in("user_id", ids)
          .in("obra_id", obras)
      : Promise.resolve({ data: [], error: null }),
  ]);
  const error = asignaciones.error ?? rolesEmpresa.error ?? equipos.error;
  if (error) throw new Error(error.message);

  const colorRolPersonalizado = new Map(rolesEmpresa.data?.map((r) => [r.id, r.color]));
  const colorDe = (userId: string, role: string) => {
    const asignado = asignaciones.data?.find(
      (a) => a.user_id === userId && a.role === role && a.custom_role_id,
    );
    return roleColor(
      role,
      asignado?.custom_role_id && colorRolPersonalizado.get(asignado.custom_role_id),
    );
  };

  const generales = new Map<string, string>();
  for (const id of ids) {
    const roles = (asignaciones.data ?? [])
      .filter((a) => a.user_id === id)
      .sort((a, b) => orden(a.role) - orden(b.role));
    if (roles[0]) generales.set(id, colorDe(id, roles[0].role));
  }
  const porObra = new Map(
    (equipos.data ?? []).map((m) => [`${m.user_id}:${m.obra_id}`, colorDe(m.user_id, m.role)]),
  );

  const general = (userId: string | null | undefined) => (userId && generales.get(userId)) || null;
  return {
    general,
    enObra: (userId: string | null | undefined, obraId: string | null | undefined) =>
      (userId && obraId && porObra.get(`${userId}:${obraId}`)) || general(userId),
  };
}
