"use client";

import { useRef, useState } from "react";
import { useServerFn } from "@/lib/server-fn/client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  listTeamMembers,
  inviteTeamMember,
  updateMemberRole,
  setMemberActive,
  deleteMemberAccount,
} from "@/lib/api-client/team.functions";
import { listCompanyRoles } from "@/lib/api-client/permisos.functions";
import { useEffectiveIsDirector, type AppRole } from "@/stores/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Plus, Pencil, Trash2, UserRoundCheck, UserRoundX, MoreHorizontal } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "@/lib/toast";

const ROLE_OPTIONS: { value: AppRole; label: string }[] = [
  { value: "residente", label: "Residente" },
  { value: "auxiliar", label: "Auxiliar" },
  { value: "administrativo", label: "Administrativo" },
  { value: "supervisor", label: "Supervisor" },
];

function useRoleOptions() {
  const list = useServerFn(listCompanyRoles);
  const q = useQuery({ queryKey: ["company-roles"], queryFn: () => list() });
  return [...ROLE_OPTIONS, ...(q.data ?? []).map((role) => ({ value: role.id, label: role.name }))];
}

type Member = {
  id: string;
  nombre_completo: string;
  email: string;
  roles: string[];
  is_active: boolean;
};

export function EquipoModule() {
  const director = useEffectiveIsDirector();
  const options = useRoleOptions();
  const roleLabel = (role: string) =>
    role === "director" ? "Director" : options.find((o) => o.value === role)?.label ?? role;

  const qc = useQueryClient();
  const fetchList = useServerFn(listTeamMembers);
  const listQ = useQuery({
    queryKey: ["team-members"],
    queryFn: () => fetchList(),
    enabled: director,
  });

  const [inviting, setInviting] = useState(false);
  const inviteTrigger = useRef<HTMLButtonElement>(null);
  const editTrigger = useRef<HTMLButtonElement | null>(null);
  const [editing, setEditing] = useState<Member | null>(null);
  const [pendingAction, setPendingAction] = useState<{
    member: Member;
    action: "deactivate" | "delete";
  } | null>(null);

  const setActive = useServerFn(setMemberActive);
  const activeM = useMutation({
    mutationFn: setActive,
    onSuccess: () => {
      toast.success("Estado de la cuenta actualizado");
      qc.invalidateQueries({ queryKey: ["team-members"] });
      setPendingAction(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const deleteAccount = useServerFn(deleteMemberAccount);
  const deleteM = useMutation({
    mutationFn: deleteAccount,
    onSuccess: () => {
      toast.success("Cuenta eliminada de Supabase Auth");
      qc.invalidateQueries({ queryKey: ["team-members"] });
      setPendingAction(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!director) {
    return <p className="text-sm text-destructive">Solo el Director puede gestionar el equipo.</p>;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <Button ref={inviteTrigger} onClick={() => setInviting(true)}>
          <Plus className="size-4 mr-1" /> Crear usuario
        </Button>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nombre</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Rol</TableHead>
              <TableHead className="w-32 text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {listQ.isLoading ? (
              <TableRow>
                <TableCell colSpan={4} className="text-sm text-muted-foreground">
                  Cargando…
                </TableCell>
              </TableRow>
            ) : (listQ.data ?? []).length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="text-sm text-muted-foreground">
                  Sin miembros aún.
                </TableCell>
              </TableRow>
            ) : (
              (listQ.data ?? []).map((m) => (
                <TableRow key={m.id}>
                  <TableCell className="font-medium">{m.nombre_completo || "—"}</TableCell>
                  <TableCell className="text-sm">{m.email}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-2">
                      {m.roles.length === 0 ? (
                        <span className="text-xs text-muted-foreground">sin rol</span>
                      ) : (
                        <Badge variant="secondary" className="text-xs">
                          {roleLabel(m.roles[0])}
                        </Badge>
                      )}
                      {!m.is_active && <Badge variant="outline">Desactivado</Badge>}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    {!m.roles.includes("director") && (
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Editar ${m.nombre_completo ?? "integrante"}`}
                        onClick={(event) => {
                          editTrigger.current = event.currentTarget;
                          setEditing(m as Member);
                        }}
                      >
                        <Pencil className="size-4" />
                      </Button>
                    )}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Acciones para ${m.nombre_completo || m.email}`}
                        >
                          <MoreHorizontal className="size-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onClick={() =>
                            m.is_active
                              ? setPendingAction({ member: m as Member, action: "deactivate" })
                              : activeM.mutate({ data: { user_id: m.id, is_active: true } })
                          }
                        >
                          {m.is_active ? <UserRoundX /> : <UserRoundCheck />}
                          {m.is_active ? "Desactivar cuenta" : "Reactivar cuenta"}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className="text-destructive focus:text-destructive"
                          onClick={() =>
                            setPendingAction({ member: m as Member, action: "delete" })
                          }
                        >
                          <Trash2 />
                          Eliminar cuenta permanentemente
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      {inviting && (
        <InviteDialog
          onReturnFocus={() => inviteTrigger.current?.focus()}
          onClose={() => setInviting(false)}
          onCreated={() => qc.invalidateQueries({ queryKey: ["team-members"] })}
        />
      )}

      {editing && (
        <EditRoleDialog
          onReturnFocus={() => editTrigger.current?.focus()}
          member={editing}
          onClose={() => setEditing(null)}
          onSaved={() => qc.invalidateQueries({ queryKey: ["team-members"] })}
        />
      )}

      <AlertDialog open={!!pendingAction} onOpenChange={(o) => !o && setPendingAction(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pendingAction?.action === "delete"
                ? "¿Eliminar cuenta permanentemente?"
                : "¿Desactivar cuenta?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingAction?.action === "delete"
                ? `Se eliminará de Supabase Auth la cuenta de ${pendingAction.member.nombre_completo || pendingAction.member.email}. Esta acción no se puede deshacer.`
                : `${pendingAction?.member.nombre_completo || pendingAction?.member.email} no podrá iniciar sesión. Su cuenta, empresa y rol se conservarán para reactivarla después.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className={
                pendingAction?.action === "delete"
                  ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  : undefined
              }
              disabled={activeM.isPending || deleteM.isPending}
              onClick={() => {
                if (!pendingAction) return;
                if (pendingAction.action === "delete") {
                  deleteM.mutate({ data: { user_id: pendingAction.member.id } });
                } else {
                  activeM.mutate({ data: { user_id: pendingAction.member.id, is_active: false } });
                }
              }}
            >
              {pendingAction?.action === "delete" ? "Eliminar permanentemente" : "Desactivar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export function InviteDialog({
  onClose,
  onCreated,
  onReturnFocus,
}: {
  onClose: () => void;
  onCreated: (userId: string) => void;
  onReturnFocus: () => void;
}) {
  const options = useRoleOptions();
  const [email, setEmail] = useState("");
  const [nombre, setNombre] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<string>("residente");

  const invite = useServerFn(inviteTeamMember);
  const m = useMutation({
    mutationFn: invite,
    onSuccess: ({ userId }) => {
      toast.success("Cuenta creada. Comparte la contraseña manualmente.");
      onCreated(userId);
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const submit = () => {
    if (!email.trim() || !nombre.trim()) return toast.error("Email y nombre requeridos");
    if (password.length < 8) return toast.error("Contraseña mínimo 8 caracteres");
    m.mutate({
      data: {
        email: email.trim(),
        nombre_completo: nombre.trim(),
        password,
        role,
      },
    });
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        className="!h-auto !max-h-[calc(100dvh-2rem)] !w-[calc(100%-2rem)] !max-w-lg"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onReturnFocus();
        }}
      >
        <DialogHeader>
          <DialogTitle>Crear cuenta de usuario</DialogTitle>
          <DialogDescription>
            La cuenta se activa de inmediato. Comparte la contraseña con el usuario por un canal
            seguro.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label htmlFor="invite-dialog-nombre-completo">Nombre completo</Label>
            <Input
              id="invite-dialog-nombre-completo"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="invite-dialog-email">Email</Label>
            <Input
              id="invite-dialog-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="invite-dialog-contrasena-temporal">Contraseña temporal</Label>
            <Input
              id="invite-dialog-contrasena-temporal"
              aria-describedby="invite-dialog-password-hint"
              type="text"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 8 caracteres"
            />
            <p id="invite-dialog-password-hint" className="text-xs text-muted-foreground mt-1">
              No se enviará correo. Cópiala y compártela manualmente.
            </p>
          </div>
          <div>
            <Label htmlFor="invite-dialog-rol">Rol</Label>
            <Select value={role} onValueChange={(v) => setRole(v)}>
              <SelectTrigger id="invite-dialog-rol" className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {options.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={submit} disabled={m.isPending}>
            {m.isPending ? "Creando…" : "Crear usuario"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EditRoleDialog({
  member,
  onClose,
  onSaved,
  onReturnFocus,
}: {
  member: Member;
  onClose: () => void;
  onSaved: () => void;
  onReturnFocus: () => void;
}) {
  const options = useRoleOptions();
  const [role, setRole] = useState<string>(member.roles[0] ?? "residente");
  const update = useServerFn(updateMemberRole);
  const m = useMutation({
    mutationFn: update,
    onSuccess: () => {
      toast.success("Rol actualizado");
      onSaved();
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        className="!h-auto !max-h-[calc(100dvh-2rem)] !w-[calc(100%-2rem)] !max-w-lg"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onReturnFocus();
        }}
      >
        <DialogHeader>
          <DialogTitle>Editar rol</DialogTitle>
          <DialogDescription>{member.nombre_completo || member.email}</DialogDescription>
        </DialogHeader>
        <div>
          <Label htmlFor="edit-role-dialog-rol">Rol</Label>
          <Select value={role} onValueChange={(v) => setRole(v)}>
            <SelectTrigger id="edit-role-dialog-rol" className="mt-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {options.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            onClick={() => m.mutate({ data: { user_id: member.id, role } })}
            disabled={m.isPending}
          >
            {m.isPending ? "Guardando…" : "Guardar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
