import { createServerFn } from "@/lib/server-fn";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { bucketAvatares } from "@/lib/avatar";
import { coloresPerfil } from "@/lib/roles/colores-perfil.server";

export const getSessionContext = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id, email, nombre_completo, company_id, avatar_url")
      .eq("id", userId)
      .maybeSingle();

    if (profileError) throw new Error(profileError.message);

    const { data: roleRows, error: rolesError } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);

    if (rolesError) throw new Error(rolesError.message);

    // Color del rol para el avatar sin foto; si falla, el avatar usa el gris base.
    const color = profile
      ? await coloresPerfil(supabase, [userId])
          .then((c) => c.general(userId))
          .catch(() => null)
      : null;

    return {
      userId,
      profile: profile ? { ...profile, color } : null,
      roles: (roleRows ?? []).map((r) => r.role),
    };
  });

const completeOnboardingSchema = z.object({
  tipo_persona: z.enum(["moral", "fisica"]),
  razon_social: z.string().trim().min(1).max(255),
  rfc: z.string().trim().min(12).max(13),
  nombre_completo: z.string().trim().min(1).max(255),
});

export const completeOnboarding = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => completeOnboardingSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { userId } = context;

    // Already has a company?
    const { data: existing } = await supabaseAdmin
      .from("profiles")
      .select("company_id")
      .eq("id", userId)
      .maybeSingle();

    if (existing?.company_id) {
      return { companyId: existing.company_id };
    }

    const { data: company, error: companyError } = await supabaseAdmin
      .from("companies")
      .insert({
        tipo_persona: data.tipo_persona,
        razon_social: data.razon_social,
        rfc: data.rfc.toUpperCase(),
        director_user_id: userId,
      })
      .select("id")
      .single();

    if (companyError) throw new Error(companyError.message);

    const { error: profileError } = await supabaseAdmin.from("profiles").upsert({
      id: userId,
      company_id: company.id,
      nombre_completo: data.nombre_completo,
      email: context.claims.email ?? "",
    });

    if (profileError) throw new Error(profileError.message);

    const { error: roleError } = await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: userId, company_id: company.id, role: "director" });

    if (roleError) throw new Error(roleError.message);

    const { error: notifError } = await supabaseAdmin.from("notificaciones").insert({
      user_id: userId,
      company_id: company.id,
      tipo: "bienvenida",
      titulo: "¡Bienvenido!",
      mensaje: "Configura los datos de tu empresa para comenzar.",
      link: "/app/configuracion",
    });
    if (notifError) console.error("welcome notification failed:", notifError.message);

    return { companyId: company.id };
  });

const updateProfileSchema = z.object({
  nombre_completo: z.string().trim().min(1).max(255),
});

export const updateMyProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => updateProfileSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: profile, error } = await supabase
      .from("profiles")
      .update({ nombre_completo: data.nombre_completo })
      .eq("id", userId)
      .select("id, email, nombre_completo, company_id, avatar_url")
      .single();
    if (error) throw new Error(error.message);
    return profile;
  });

const avatarSchema = z.object({
  // null quita la foto; si no, la ruta recién subida al bucket de avatares.
  path: z
    .string()
    .trim()
    .max(500)
    .regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(png|jpg|jpeg|webp)$/)
    .nullable(),
});

export const updateMyAvatar = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => avatarSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: actual, error: actualError } = await supabase
      .from("profiles")
      .select("company_id, avatar_url")
      .eq("id", userId)
      .single();
    if (actualError) throw new Error(actualError.message);
    if (data.path && !data.path.startsWith(`${actual.company_id}/${userId}/`)) {
      throw new Error("Ruta de foto no válida");
    }
    const { data: profile, error } = await supabase
      .from("profiles")
      .update({ avatar_url: data.path })
      .eq("id", userId)
      .select("id, email, nombre_completo, company_id, avatar_url")
      .single();
    if (error) throw new Error(error.message);
    // La foto anterior ya no se usa; si no se puede borrar, sólo queda huérfana.
    if (actual.avatar_url && actual.avatar_url !== data.path) {
      await supabase.storage.from(bucketAvatares).remove([actual.avatar_url]);
    }
    return profile;
  });
