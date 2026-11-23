"use client";

import { useId, useState } from "react";
import { useServerFn } from "@/lib/server-fn/client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/lib/toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { crearCliente, actualizarCliente } from "@/lib/api-client/clientes.functions";

import { ESTADOS_MX } from "@/lib/mx-estados";

function clienteErrorMessage(error: Error) {
  const message = error.message;
  if (message.includes('"rfc"') && (message.includes("too_small") || message.includes("invalid_string"))) {
    return "Revisa el RFC. Debe tener el formato correcto: 12 caracteres para persona moral o 13 para persona física.";
  }
  return message;
}

export type ClienteFormInitial = {
  id?: string;
  tipo_persona: "moral" | "fisica";
  razon_social: string;
  rfc: string;
  regimen_fiscal?: string | null;
  calle?: string | null;
  numero_exterior?: string | null;
  numero_interior?: string | null;
  colonia?: string | null;
  municipio?: string | null;
  estado?: string | null;
  codigo_postal?: string | null;
  telefono?: string | null;
  correo?: string | null;
  contacto_nombre?: string | null;
  contacto_telefono?: string | null;
  curp?: string | null;
  condiciones_pago?: number | null;
  limite_credito?: number | null;
  banco?: string | null;
  clabe?: string | null;
  beneficiario?: string | null;
};

const EMPTY: ClienteFormInitial = {
  tipo_persona: "moral",
  razon_social: "",
  rfc: "",
};

const REGIMENES_MORAL = [
  "601 — General de Ley Personas Morales",
  "603 — Personas Morales con Fines no Lucrativos",
  "620 — Sociedades Cooperativas de Producción",
  "622 — Actividades Agrícolas, Ganaderas, Silvícolas y Pesqueras",
  "623 — Opcional para Grupos de Sociedades",
  "626 — Régimen Simplificado de Confianza (RESICO)",
];

const REGIMENES_FISICA = [
  "605 — Sueldos y Salarios e Ingresos Asimilados",
  "606 — Arrendamiento",
  "607 — Régimen de Enajenación o Adquisición de Bienes",
  "608 — Demás Ingresos",
  "612 — Personas Físicas con Actividades Empresariales y Profesionales",
  "616 — Sin Obligaciones Fiscales",
  "621 — Incorporación Fiscal",
  "626 — Régimen Simplificado de Confianza (RESICO)",
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <h3 className="text-xs uppercase tracking-wider text-muted-foreground font-medium">
        {title}
      </h3>
      <div className="space-y-3">{children}</div>
    </div>
  );
}

export function ClienteFormDialog({
  open,
  onClose,
  initial,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  initial?: ClienteFormInitial | null;
  onSaved?: (clienteId?: string) => void;
}) {
  const fieldId = useId();
  const isEdit = !!initial?.id;
  const base: ClienteFormInitial = initial ?? EMPTY;

  const [f, setF] = useState<ClienteFormInitial>(base);
  const set = <K extends keyof ClienteFormInitial>(k: K, v: ClienteFormInitial[K]) =>
    setF((p) => ({ ...p, [k]: v }));

  const qc = useQueryClient();
  const create = useServerFn(crearCliente);
  const update = useServerFn(actualizarCliente);

  const createM = useMutation({
    mutationFn: create,
    onSuccess: (c) => {
      toast.success("Cliente creado");
      qc.invalidateQueries({ queryKey: ["clientes"] });
      onSaved?.(c?.id);
      onClose();
    },
    onError: (e: Error) => toast.error(clienteErrorMessage(e)),
  });
  const updateM = useMutation({
    mutationFn: update,
    onSuccess: () => {
      toast.success("Cliente actualizado");
      qc.invalidateQueries({ queryKey: ["clientes"] });
      qc.invalidateQueries({ queryKey: ["cliente", initial?.id] });
      onSaved?.(initial?.id);
      onClose();
    },
    onError: (e: Error) => toast.error(clienteErrorMessage(e)),
  });

  const submit = () => {
    if (!f.razon_social.trim()) return toast.error("Razón social requerida");
    const rfc = f.rfc.trim().toUpperCase();
    const len = f.tipo_persona === "moral" ? 12 : 13;
    if (rfc.length !== len) {
      return toast.error(
        `RFC debe tener ${len} caracteres para persona ${f.tipo_persona === "moral" ? "moral" : "física"}`,
      );
    }
    if (!/^[A-ZÑ&]{3,4}\d{6}[A-Z\d]{3}$/.test(rfc)) {
      return toast.error("El RFC no tiene un formato válido. Verifica las letras, la fecha y los últimos 3 caracteres.");
    }
    if (f.clabe && !/^\d{18}$/.test(f.clabe)) {
      return toast.error("CLABE debe ser 18 dígitos numéricos");
    }

    const payload = {
      tipo_persona: f.tipo_persona,
      razon_social: f.razon_social.trim(),
      rfc,
      regimen_fiscal: f.regimen_fiscal?.trim() || null,
      calle: f.calle?.trim() || null,
      numero_exterior: f.numero_exterior?.trim() || null,
      numero_interior: f.numero_interior?.trim() || null,
      colonia: f.colonia?.trim() || null,
      municipio: f.municipio?.trim() || null,
      estado: f.estado?.trim() || null,
      codigo_postal: f.codigo_postal?.trim() || null,
      telefono: f.telefono?.trim() || null,
      correo: f.correo?.trim() || null,
      contacto_nombre: f.contacto_nombre?.trim() || null,
      contacto_telefono: f.contacto_telefono?.trim() || null,
      curp: f.curp?.trim().toUpperCase() || null,
      condiciones_pago:
        f.condiciones_pago == null || isNaN(Number(f.condiciones_pago))
          ? null
          : Number(f.condiciones_pago),
      limite_credito:
        f.limite_credito == null || isNaN(Number(f.limite_credito))
          ? null
          : Number(f.limite_credito),
      banco: f.banco?.trim() || null,
      clabe: f.clabe?.trim() || null,
      beneficiario: f.beneficiario?.trim() || null,
    };

    if (isEdit && initial?.id) {
      updateM.mutate({ data: { ...payload, id: initial.id } });
    } else {
      createM.mutate({ data: payload });
    }
  };

  const pending = createM.isPending || updateM.isPending;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !pending && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Editar cliente" : "Nuevo cliente"}</DialogTitle>
          
        </DialogHeader>

        <div className="space-y-6 py-2">
          <Section title="Identificación">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor={`${fieldId}-1`}>Tipo de persona</Label>
                <Select
                  value={f.tipo_persona}
                  onValueChange={(v) => {
                    const next = v as "moral" | "fisica";
                    setF((p) => ({
                      ...p,
                      tipo_persona: next,
                      regimen_fiscal: p.tipo_persona === next ? p.regimen_fiscal : null,
                    }));
                  }}
                >
                  <SelectTrigger id={`${fieldId}-1`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="moral">Persona moral</SelectItem>
                    <SelectItem value="fisica">Persona física</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor={`${fieldId}-2`}>RFC</Label>
                <Input id={`${fieldId}-2`}
                  value={f.rfc}
                  onChange={(e) => set("rfc", e.target.value.toUpperCase())}
                  maxLength={13}
                  className="font-mono uppercase"
                />
              </div>
            </div>
            <div>
              <Label htmlFor={`${fieldId}-3`}>{f.tipo_persona === "moral" ? "Razón social" : "Nombre completo"}</Label>
              <Input id={`${fieldId}-3`} value={f.razon_social} onChange={(e) => set("razon_social", e.target.value)} />
            </div>
            {f.tipo_persona === "fisica" && (
              <div>
                <Label htmlFor={`${fieldId}-4`}>CURP</Label>
                <Input id={`${fieldId}-4`}
                  value={f.curp ?? ""}
                  onChange={(e) => set("curp", e.target.value.toUpperCase())}
                  maxLength={18}
                  className="font-mono uppercase"
                />
              </div>
            )}
            <div>
              <Label htmlFor={`${fieldId}-5`}>Régimen fiscal</Label>
              <Select
                value={f.regimen_fiscal ?? ""}
                onValueChange={(v) => set("regimen_fiscal", v)}
              >
                <SelectTrigger id={`${fieldId}-5`}>
                  <SelectValue placeholder="Selecciona un régimen fiscal" />
                </SelectTrigger>
                <SelectContent>
                  {(f.tipo_persona === "moral" ? REGIMENES_MORAL : REGIMENES_FISICA).map((r) => (
                    <SelectItem key={r} value={r}>
                      {r}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </Section>

          <Section title="Dirección fiscal">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="sm:col-span-2">
                <Label htmlFor={`${fieldId}-6`}>Calle</Label>
                <Input id={`${fieldId}-6`} value={f.calle ?? ""} onChange={(e) => set("calle", e.target.value)} />
              </div>
              <div>
                <Label htmlFor={`${fieldId}-7`}>Núm. exterior</Label>
                <Input id={`${fieldId}-7`}
                  value={f.numero_exterior ?? ""}
                  onChange={(e) => set("numero_exterior", e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor={`${fieldId}-8`}>Núm. interior</Label>
                <Input id={`${fieldId}-8`}
                  value={f.numero_interior ?? ""}
                  onChange={(e) => set("numero_interior", e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label htmlFor={`${fieldId}-9`}>Colonia</Label>
                <Input id={`${fieldId}-9`} value={f.colonia ?? ""} onChange={(e) => set("colonia", e.target.value)} />
              </div>
              <div>
                <Label htmlFor={`${fieldId}-10`}>Municipio / Alcaldía</Label>
                <Input id={`${fieldId}-10`}
                  value={f.municipio ?? ""}
                  onChange={(e) => set("municipio", e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor={`${fieldId}-11`}>Estado</Label>
                <Select value={f.estado ?? ""} onValueChange={(v) => set("estado", v)}>
                  <SelectTrigger id={`${fieldId}-11`}>
                    <SelectValue placeholder="Selecciona estado" />
                  </SelectTrigger>
                  <SelectContent>
                    {ESTADOS_MX.map((e) => (
                      <SelectItem key={e} value={e}>
                        {e}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor={`${fieldId}-12`}>Código postal</Label>
                <Input id={`${fieldId}-12`}
                  value={f.codigo_postal ?? ""}
                  onChange={(e) => set("codigo_postal", e.target.value)}
                  maxLength={5}
                />
              </div>
            </div>
          </Section>

          <Section title="Contacto">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor={`${fieldId}-13`}>Teléfono</Label>
                <Input id={`${fieldId}-13`} value={f.telefono ?? ""} onChange={(e) => set("telefono", e.target.value)} />
              </div>
              <div>
                <Label htmlFor={`${fieldId}-14`}>Correo</Label>
                <Input id={`${fieldId}-14`}
                  type="email"
                  value={f.correo ?? ""}
                  onChange={(e) => set("correo", e.target.value)}
                />
              </div>
            </div>
            {f.tipo_persona === "moral" && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor={`${fieldId}-15`}>Contacto principal</Label>
                  <Input id={`${fieldId}-15`}
                    value={f.contacto_nombre ?? ""}
                    onChange={(e) => set("contacto_nombre", e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor={`${fieldId}-16`}>Teléfono del contacto</Label>
                  <Input id={`${fieldId}-16`}
                    value={f.contacto_telefono ?? ""}
                    onChange={(e) => set("contacto_telefono", e.target.value)}
                  />
                </div>
              </div>
            )}
          </Section>

          <Section title="Comercial">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor={`${fieldId}-17`}>Condiciones de pago (días)</Label>
                <Input id={`${fieldId}-17`}
                  type="number"
                  min={0}
                  value={f.condiciones_pago ?? ""}
                  onChange={(e) =>
                    set("condiciones_pago", e.target.value === "" ? null : Number(e.target.value))
                  }
                />
              </div>
              <div>
                <Label htmlFor={`${fieldId}-18`}>Límite de crédito (MXN)</Label>
                <Input id={`${fieldId}-18`}
                  type="number"
                  min={0}
                  step="0.01"
                  value={f.limite_credito ?? ""}
                  onChange={(e) =>
                    set("limite_credito", e.target.value === "" ? null : Number(e.target.value))
                  }
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <Label htmlFor={`${fieldId}-19`}>Banco</Label>
                <Input id={`${fieldId}-19`} value={f.banco ?? ""} onChange={(e) => set("banco", e.target.value)} />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor={`${fieldId}-20`}>CLABE (18 dígitos)</Label>
                <Input id={`${fieldId}-20`}
                  value={f.clabe ?? ""}
                  onChange={(e) => set("clabe", e.target.value.replace(/\D/g, ""))}
                  maxLength={18}
                  className="font-mono"
                />
              </div>
            </div>
            <div>
              <Label htmlFor={`${fieldId}-21`}>Beneficiario</Label>
              <Input id={`${fieldId}-21`}
                value={f.beneficiario ?? ""}
                onChange={(e) => set("beneficiario", e.target.value)}
              />
            </div>
          </Section>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Cancelar
          </Button>
          <Button onClick={submit} disabled={pending}>
            {pending ? "Guardando…" : isEdit ? "Guardar cambios" : "Crear cliente"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
