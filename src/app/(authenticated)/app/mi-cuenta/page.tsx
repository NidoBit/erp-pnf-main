"use client";

import { useRef, useState } from "react";
import { Camera, Trash2 } from "lucide-react";
import { useServerFn } from "@/lib/server-fn/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/lib/toast";
import { useAuthStore, type AppRole } from "@/stores/auth";
import { supabase } from "@/integrations/supabase/client";
import { updateMyAvatar, updateMyProfile } from "@/lib/api-client/auth.functions";
import { PerfilAvatar } from "@/components/PerfilAvatar";
import { bucketAvatares, maxAvatar, tiposAvatar } from "@/lib/avatar";

const ROLE_LABELS: Record<AppRole, string> = {
  director: "Director",
  residente: "Residente",
  auxiliar: "Auxiliar",
  administrativo: "Administrativo",
  supervisor: "Supervisor",
};

export default function MiCuentaPage() {
  const profile = useAuthStore((s) => s.profile);
  const roles = useAuthStore((s) => s.roles);
  const setProfile = useAuthStore((s) => s.setProfile);
  const updateFn = useServerFn(updateMyProfile);
  const avatarFn = useServerFn(updateMyAvatar);
  const archivoRef = useRef<HTMLInputElement>(null);
  const [savingAvatar, setSavingAvatar] = useState(false);

  const [nombre, setNombre] = useState(profile?.nombre_completo ?? "");
  const [savingProfile, setSavingProfile] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const rolUsuario =
    roles.map((role) => ROLE_LABELS[role] ?? role).join(", ") || "Sin rol asignado";

  const onSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) return;
    setSavingProfile(true);
    try {
      const updated = await updateFn({ data: { nombre_completo: nombre.trim() } });
      setProfile({
        id: updated.id,
        email: updated.email ?? profile?.email ?? "",
        nombre_completo: updated.nombre_completo ?? "",
        company_id: updated.company_id ?? null,
        avatar_url: updated.avatar_url ?? null,
        color: profile?.color ?? null,
      });
      toast.success("Perfil actualizado");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al actualizar");
    } finally {
      setSavingProfile(false);
    }
  };

  const guardarAvatar = async (path: string | null) => {
    const updated = await avatarFn({ data: { path } });
    setProfile({
      id: updated.id,
      email: updated.email ?? profile?.email ?? "",
      nombre_completo: updated.nombre_completo ?? "",
      company_id: updated.company_id ?? null,
      avatar_url: updated.avatar_url ?? null,
      color: profile?.color ?? null,
    });
  };

  const onElegirFoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0];
    e.target.value = "";
    if (!archivo || !profile) return;
    const ext = tiposAvatar[archivo.type as keyof typeof tiposAvatar];
    if (!ext) {
      toast.error("La foto debe ser PNG, JPG o WEBP");
      return;
    }
    if (archivo.size > maxAvatar) {
      toast.error("La foto no puede pesar más de 2 MB");
      return;
    }
    if (!profile.company_id) {
      toast.error("Tu usuario no tiene empresa asociada");
      return;
    }
    setSavingAvatar(true);
    const path = `${profile.company_id}/${profile.id}/${crypto.randomUUID()}.${ext}`;
    try {
      const { error } = await supabase.storage
        .from(bucketAvatares)
        .upload(path, archivo, { contentType: archivo.type, cacheControl: "31536000" });
      if (error) throw error;
      try {
        await guardarAvatar(path);
      } catch (err) {
        await supabase.storage.from(bucketAvatares).remove([path]);
        throw err;
      }
      toast.success("Foto de perfil actualizada");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo subir la foto");
    } finally {
      setSavingAvatar(false);
    }
  };

  const onQuitarFoto = async () => {
    setSavingAvatar(true);
    try {
      await guardarAvatar(null);
      toast.success("Foto de perfil eliminada");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo quitar la foto");
    } finally {
      setSavingAvatar(false);
    }
  };

  const onChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      toast.error("La contraseña debe tener al menos 8 caracteres");
      return;
    }
    if (password !== confirm) {
      toast.error("Las contraseñas no coinciden");
      return;
    }
    setSavingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setPassword("");
      setConfirm("");
      toast.success("Contraseña actualizada");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al cambiar contraseña");
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Mi cuenta</h1>
      </header>

      <div className="grid gap-6 lg:grid-cols-2 items-stretch">
        <Card className="h-full">
          <CardHeader>
            <CardTitle>Perfil</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="mb-6 flex items-center gap-4">
              <PerfilAvatar
                color={profile?.color}
                nombre={profile?.nombre_completo}
                avatarUrl={profile?.avatar_url}
                className="size-20 text-xl [&>span]:text-xl"
                tooltip={false}
              />
              <div className="space-y-2">
                <p className="text-sm font-medium">Foto de perfil</p>
                <div className="flex flex-wrap gap-2">
                  <input
                    ref={archivoRef}
                    type="file"
                    accept={Object.keys(tiposAvatar).join(",")}
                    className="sr-only"
                    tabIndex={-1}
                    aria-hidden
                    onChange={onElegirFoto}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={savingAvatar}
                    onClick={() => archivoRef.current?.click()}
                  >
                    <Camera className="mr-2 size-4" aria-hidden />
                    {savingAvatar
                      ? "Guardando…"
                      : profile?.avatar_url
                        ? "Cambiar foto"
                        : "Cargar foto"}
                  </Button>
                  {profile?.avatar_url && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={savingAvatar}
                      onClick={onQuitarFoto}
                    >
                      <Trash2 className="mr-2 size-4" aria-hidden />
                      Quitar
                    </Button>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">PNG, JPG o WEBP, máximo 2 MB.</p>
              </div>
            </div>
            <form onSubmit={onSaveProfile} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" value={profile?.email ?? ""} disabled />
              </div>
              <div className="space-y-2">
                <Label htmlFor="rol">Rol</Label>
                <Input id="rol" value={rolUsuario} disabled />
              </div>
              <div className="space-y-2">
                <Label htmlFor="nombre">Nombre completo</Label>
                <Input
                  id="nombre"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" disabled={savingProfile}>
                {savingProfile ? "Guardando…" : "Guardar cambios"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="h-full">
          <CardHeader>
            <CardTitle>Cambiar contraseña</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={onChangePassword} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="password">Nueva contraseña</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={8}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm">Confirmar contraseña</Label>
                <Input
                  id="confirm"
                  type="password"
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  minLength={8}
                  required
                />
              </div>
              <Button type="submit" disabled={savingPassword}>
                {savingPassword ? "Guardando…" : "Actualizar contraseña"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
