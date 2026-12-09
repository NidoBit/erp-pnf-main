import { createServerFn, type ServerFnContext } from "@/lib/server-fn";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const ROLES = ["director", "residente", "auxiliar", "administrativo", "supervisor"] as const;
const assignableRoleEnum = z.union([
  z.enum(["residente", "auxiliar", "administrativo", "supervisor"]),
  z.string().uuid(),
]);

async function resolveRole(supabase: ServerFnContext["supabase"], companyId: string, role: string) {
  if (ROLES.includes(role as (typeof ROLES)[number])) {
    return { role: role as (typeof ROLES)[number], custom_role_id: null };
  }
  const { data, error } = await supabase
    .from("company_roles")
    .select("id, base_role")
    .eq("id", role)
    .eq("company_id", companyId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Rol no válido para esta empresa");
  return { role: data.base_role as (typeof ROLES)[number], custom_role_id: data.id as string };
}

/** Verify the caller is a Director of their own company. Returns companyId. */

async function requireDirector(supabase: any, userId: string): Promise<string> {
  const { data: profile } = await supabase
    .from("profiles")
    .select("company_id")
    .eq("id", userId)
    .maybeSingle();
  if (!profile?.company_id) throw new Error("Sin empresa");

  const { data: roleRow } = await supabase
    .from("user_roles")
    .select("id")
    .eq("user_id", userId)
    .eq("company_id", profile.company_id)
    .eq("role", "director")
    .maybeSingle();
  if (!roleRow) throw new Error("Solo el Director puede gestionar el equipo");
  return profile.company_id as string;
}

export const listTeamMembers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: profile } = await supabase
      .from("profiles")
      .select("company_id")
      .eq("id", userId)
      .maybeSingle();
    if (!profile?.company_id) return [];

    const { data: members, error } = await supabase
      .from("profiles")
      .select("id, nombre_completo, email, created_at, is_active")
      .eq("company_id", profile.company_id)
      .order("nombre_completo");
    if (error) throw new Error(error.message);

    const { data: roles, error: rolesError } = await supabase
      .from("user_roles")
      .select("user_id, role, custom_role_id")
      .eq("company_id", profile.company_id);
    if (rolesError) throw new Error(rolesError.message);

    const rolesByUser = new Map<string, string[]>();
    for (const r of roles ?? []) {
      const arr = rolesByUser.get(r.user_id) ?? [];
      arr.push(r.custom_role_id ?? r.role);
      rolesByUser.set(r.user_id, arr);
    }

    return (members ?? []).map((m) => ({
      ...m,
      roles: rolesByUser.get(m.id) ?? [],
    }));
  });

const inviteSchema = z.object({
  email: z.string().trim().email().max(255),
  nombre_completo: z.string().trim().min(1).max(255),
  password: z.string().min(8).max(72),
  role: assignableRoleEnum,
});

export const inviteTeamMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => inviteSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const companyId = await requireDirector(supabase, userId);

    const assignment = await resolveRole(supabase, companyId, data.role);

    // Create the auth user with confirmed email (no email sent).
    const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { nombre_completo: data.nombre_completo },
    });
    if (createErr || !created.user)
      throw new Error(createErr?.message ?? "No se pudo crear usuario");

    const newUserId = created.user.id;

    // The handle_new_user trigger creates the profile row. Attach to company.
    const { error: profErr } = await supabaseAdmin
      .from("profiles")
      .update({ company_id: companyId, nombre_completo: data.nombre_completo })
      .eq("id", newUserId);
    if (profErr) throw new Error(profErr.message);

    // Insert single role row.
    const { error: rolesErr } = await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: newUserId, company_id: companyId, ...assignment });
    if (rolesErr) throw new Error(rolesErr.message);

    return { userId: newUserId };
  });

const updateRoleSchema = z.object({
  user_id: z.string().uuid(),
  role: assignableRoleEnum,
});

export const updateMemberRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => updateRoleSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const companyId = await requireDirector(supabase, userId);

    const assignment = await resolveRole(supabase, companyId, data.role);
    const { data: member, error: memberError } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("id", data.user_id)
      .eq("company_id", companyId)
      .maybeSingle();
    if (memberError) throw new Error(memberError.message);
    if (!member) throw new Error("El usuario no pertenece a esta empresa");

    if (data.user_id === userId && data.role !== "director") {
      throw new Error("No puedes quitarte el rol de Director");
    }

    const { error: delErr } = await supabaseAdmin
      .from("user_roles")
      .delete()
      .eq("user_id", data.user_id)
      .eq("company_id", companyId);
    if (delErr) throw new Error(delErr.message);

    const { error: insErr } = await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: data.user_id, company_id: companyId, ...assignment });
    if (insErr) throw new Error(insErr.message);

    return { ok: true };
  });

async function requireCompanyMember(
  supabase: any,
  userId: string,
  companyId: string,
  ensureAnotherActiveDirector: boolean,
) {
  const { data: member, error } = await supabaseAdmin
    .from("profiles")
    .select("id, is_active")
    .eq("id", userId)
    .eq("company_id", companyId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!member) throw new Error("El usuario no pertenece a esta empresa");

  const { data: roleRows, error: rolesError } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("company_id", companyId);
  if (rolesError) throw new Error(rolesError.message);

  if (ensureAnotherActiveDirector && roleRows?.some((row) => row.role === "director")) {
    const { data: directors, error: directorsError } = await supabaseAdmin
      .from("user_roles")
      .select("user_id")
      .eq("company_id", companyId)
      .eq("role", "director");
    if (directorsError) throw new Error(directorsError.message);
    const otherDirectorIds = (directors ?? [])
      .map((row) => row.user_id)
      .filter((id) => id !== userId);
    const { data: activeDirectors, error: activeDirectorsError } = otherDirectorIds.length
      ? await supabaseAdmin
          .from("profiles")
          .select("id")
          .in("id", otherDirectorIds)
          .eq("is_active", true)
      : { data: [], error: null };
    if (activeDirectorsError) throw new Error(activeDirectorsError.message);
    if (!activeDirectors?.length) {
      throw new Error("No puedes desactivar o eliminar al único Director de la empresa");
    }
  }
  return member;
}

export const setMemberActive = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ user_id: z.string().uuid(), is_active: z.boolean() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const companyId = await requireDirector(supabase, userId);
    if (data.user_id === userId) throw new Error("No puedes removerte a ti mismo");
    const member = await requireCompanyMember(supabase, data.user_id, companyId, !data.is_active);
    if (member.is_active === data.is_active) return { ok: true };

    const { error: authError } = await supabaseAdmin.auth.admin.updateUserById(data.user_id, {
      ban_duration: data.is_active ? "none" : "876000h",
    });
    if (authError) throw new Error(authError.message);

    const { error } = await supabaseAdmin
      .from("profiles")
      .update({ is_active: data.is_active })
      .eq("id", data.user_id)
      .eq("company_id", companyId);
    if (error) {
      await supabaseAdmin.auth.admin.updateUserById(data.user_id, {
        ban_duration: data.is_active ? "876000h" : "none",
      });
      throw new Error(error.message);
    }

    return { ok: true };
  });

export const deleteMemberAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ user_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const companyId = await requireDirector(supabase, userId);
    if (data.user_id === userId) throw new Error("No puedes eliminar tu propia cuenta");
    await requireCompanyMember(supabase, data.user_id, companyId, true);

    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.user_id);
    if (error) throw new Error(error.message);

    return { ok: true };
  });
