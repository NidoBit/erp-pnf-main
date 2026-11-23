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
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { crearTercero, actualizarTercero } from "@/lib/api-client/terceros.functions";
import {
  CATEGORIAS,
  REGIMENES_FISICA,
  REGIMENES_MORAL,
  type TerceroCategoria,
  type TipoPersona,
} from "./constants";
import { ESTADOS_MX } from "@/lib/mx-estados";

export type TerceroFormInitial = {
  id?: string;
  tipo_persona: TipoPersona;
  razon_social: string;
  nombre_comercial?: string | null;
  rfc: string;
  curp?: string | null;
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
  categoria: TerceroCategoria;
  categoria_productos?: string | null;
  credito_disponible?: number | null;
  dias_credito?: number | null;
  requiere_factura?: boolean;
  banco?: string | null;
  clabe?: string | null;
  beneficiario?: string | null;
  retencion_iva?: boolean;
  retencion_iva_pct?: number | null;
  retencion_isr?: boolean;
  retencion_isr_pct?: number | null;
  tipo_trabajos?: string | null;
  fondo_garantia?: boolean;
  fondo_garantia_pct?: number | null;
  disponible_renta?: boolean;
};

const EMPTY: TerceroFormInitial = {
  tipo_persona: "moral",
  razon_social: "",
  rfc: "",
  categoria: "proveedor",
  requiere_factura: true,
  retencion_iva: false,
  retencion_isr: false,
  fondo_garantia: false,
  disponible_renta: false,
};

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

export function TerceroFormDialog({
  open,
  onClose,
  initial,
  onSaved,
  categoriaFija,
}: {
  open: boolean;
  onClose: () => void;
  initial?: TerceroFormInitial | null;
  onSaved?: (id?: string) => void;
  categoriaFija?: TerceroCategoria;
}) {
  const fieldId = useId();
  const isEdit = !!initial?.id;
  const base: TerceroFormInitial = initial ?? {
    ...EMPTY,
    categoria: categoriaFija ?? EMPTY.categoria,
  };

  const [f, setF] = useState<TerceroFormInitial>(base);
  const set = <K extends keyof TerceroFormInitial>(k: K, v: TerceroFormInitial[K]) =>
    setF((p) => ({ ...p, [k]: v }));

  const qc = useQueryClient();
  const create = useServerFn(crearTercero);
  const update = useServerFn(actualizarTercero);

  const createM = useMutation({
    mutationFn: create,
    onSuccess: (t) => {
      toast.success("Creado");
      qc.invalidateQueries({ queryKey: ["terceros"] });
      onSaved?.(t?.id);
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const updateM = useMutation({
    mutationFn: update,
    onSuccess: () => {
      toast.success("Actualizado");
      qc.invalidateQueries({ queryKey: ["terceros"] });
      qc.invalidateQueries({ queryKey: ["tercero", initial?.id] });
      onSaved?.(initial?.id);
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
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
    if (f.clabe && !/^\d{18}$/.test(f.clabe)) {
      return toast.error("CLABE debe ser 18 dígitos numéricos");
    }

    const numOrNull = (v: number | null | undefined) =>
      v == null || isNaN(Number(v)) ? null : Number(v);

    const payload = {
      tipo_persona: f.tipo_persona,
      razon_social: f.razon_social.trim(),
      nombre_comercial: f.nombre_comercial?.trim() || null,
      rfc,
      curp: f.curp?.trim().toUpperCase() || null,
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
      categoria: f.categoria,
      categoria_productos: f.categoria_productos?.trim() || null,
      credito_disponible: numOrNull(f.credito_disponible),
      dias_credito: numOrNull(f.dias_credito),
      requiere_factura: !!f.requiere_factura,
      banco: f.banco?.trim() || null,
      clabe: f.clabe?.trim() || null,
      beneficiario: f.beneficiario?.trim() || null,
      retencion_iva: !!f.retencion_iva,
      retencion_iva_pct: numOrNull(f.retencion_iva_pct),
      retencion_isr: !!f.retencion_isr,
      retencion_isr_pct: numOrNull(f.retencion_isr_pct),
      tipo_trabajos: f.tipo_trabajos?.trim() || null,
      fondo_garantia: !!f.fondo_garantia,
      fondo_garantia_pct: numOrNull(f.fondo_garantia_pct),
      disponible_renta: !!f.disponible_renta,
    };

    if (isEdit && initial?.id) {
      updateM.mutate({ data: { ...payload, id: initial.id } });
    } else {
      createM.mutate({ data: payload });
    }
  };

  const pending = createM.isPending || updateM.isPending;
  const showProveedor = f.categoria === "proveedor" || f.categoria === "ambos";
  const showContratista = f.categoria === "contratista" || f.categoria === "ambos";

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !pending && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Editar tercero" : "Nuevo proveedor / contratista"}</DialogTitle>
          
        </DialogHeader>

        <div className="space-y-6 py-2">
          <Section title="Categoría">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor={`${fieldId}-campo-1`}>Categoría</Label>
                <Select
                  value={f.categoria}
                  disabled={!!categoriaFija}
                  onValueChange={(v) => set("categoria", v as TerceroCategoria)}
                >
                  <SelectTrigger id={`${fieldId}-campo-1`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIAS.map((c) => (
                      <SelectItem key={c.value} value={c.value}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor={`${fieldId}-campo-2`}>Tipo de persona</Label>
                <Select
                  value={f.tipo_persona}
                  onValueChange={(v) => {
                    const next = v as TipoPersona;
                    setF((p) => ({
                      ...p,
                      tipo_persona: next,
                      regimen_fiscal: p.tipo_persona === next ? p.regimen_fiscal : null,
                    }));
                  }}
                >
                  <SelectTrigger id={`${fieldId}-campo-2`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="moral">Persona moral</SelectItem>
                    <SelectItem value="fisica">Persona física</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </Section>

          <Section title="Identificación">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor={`${fieldId}-campo-3`}>RFC</Label>
                <Input id={`${fieldId}-campo-3`}
                  value={f.rfc}
                  onChange={(e) => set("rfc", e.target.value.toUpperCase())}
                  maxLength={13}
                  className="font-mono uppercase"
                />
              </div>
              {f.tipo_persona === "fisica" && (
                <div>
                  <Label htmlFor={`${fieldId}-campo-4`}>CURP</Label>
                  <Input id={`${fieldId}-campo-4`}
                    value={f.curp ?? ""}
                    onChange={(e) => set("curp", e.target.value.toUpperCase())}
                    maxLength={18}
                    className="font-mono uppercase"
                  />
                </div>
              )}
            </div>
            <div>
              <Label htmlFor={`${fieldId}-campo-5`}>{f.tipo_persona === "moral" ? "Razón social" : "Nombre completo"}</Label>
              <Input id={`${fieldId}-campo-5`} value={f.razon_social} onChange={(e) => set("razon_social", e.target.value)} />
            </div>
            <div>
              <Label htmlFor={`${fieldId}-campo-6`}>Nombre comercial</Label>
              <Input id={`${fieldId}-campo-6`}
                value={f.nombre_comercial ?? ""}
                onChange={(e) => set("nombre_comercial", e.target.value)}
                placeholder="Opcional"
              />
            </div>
            <div>
              <Label htmlFor={`${fieldId}-campo-7`}>Régimen fiscal</Label>
              <Select
                value={f.regimen_fiscal ?? ""}
                onValueChange={(v) => set("regimen_fiscal", v)}
              >
                <SelectTrigger id={`${fieldId}-campo-7`}>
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
                <Label htmlFor={`${fieldId}-campo-8`}>Calle</Label>
                <Input id={`${fieldId}-campo-8`} value={f.calle ?? ""} onChange={(e) => set("calle", e.target.value)} />
              </div>
              <div>
                <Label htmlFor={`${fieldId}-campo-9`}>Núm. exterior</Label>
                <Input id={`${fieldId}-campo-9`}
                  value={f.numero_exterior ?? ""}
                  onChange={(e) => set("numero_exterior", e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor={`${fieldId}-campo-10`}>Núm. interior</Label>
                <Input id={`${fieldId}-campo-10`}
                  value={f.numero_interior ?? ""}
                  onChange={(e) => set("numero_interior", e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label htmlFor={`${fieldId}-campo-11`}>Colonia</Label>
                <Input id={`${fieldId}-campo-11`} value={f.colonia ?? ""} onChange={(e) => set("colonia", e.target.value)} />
              </div>
              <div>
                <Label htmlFor={`${fieldId}-campo-12`}>Municipio / Alcaldía</Label>
                <Input id={`${fieldId}-campo-12`}
                  value={f.municipio ?? ""}
                  onChange={(e) => set("municipio", e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor={`${fieldId}-campo-13`}>Estado</Label>
                <Select value={f.estado ?? ""} onValueChange={(v) => set("estado", v)}>
                  <SelectTrigger id={`${fieldId}-campo-13`}>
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
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label htmlFor={`${fieldId}-campo-14`}>Código postal</Label>
                <Input id={`${fieldId}-campo-14`}
                  value={f.codigo_postal ?? ""}
                  onChange={(e) =>
                    set("codigo_postal", e.target.value.replace(/\D/g, "").slice(0, 5))
                  }
                  maxLength={5}
                  inputMode="numeric"
                />
              </div>
            </div>
          </Section>

          <Section title="Contacto">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor={`${fieldId}-campo-15`}>Teléfono</Label>
                <Input id={`${fieldId}-campo-15`} value={f.telefono ?? ""} onChange={(e) => set("telefono", e.target.value)} />
              </div>
              <div>
                <Label htmlFor={`${fieldId}-campo-16`}>Correo</Label>
                <Input id={`${fieldId}-campo-16`}
                  type="email"
                  value={f.correo ?? ""}
                  onChange={(e) => set("correo", e.target.value)}
                />
              </div>
            </div>
            {f.tipo_persona === "moral" && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor={`${fieldId}-campo-17`}>Contacto principal</Label>
                  <Input id={`${fieldId}-campo-17`}
                    value={f.contacto_nombre ?? ""}
                    onChange={(e) => set("contacto_nombre", e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor={`${fieldId}-campo-18`}>Teléfono del contacto</Label>
                  <Input id={`${fieldId}-campo-18`}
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
                <Label htmlFor={`${fieldId}-campo-19`}>Días de crédito</Label>
                <Input id={`${fieldId}-campo-19`}
                  type="number"
                  min={0}
                  value={f.dias_credito ?? ""}
                  onChange={(e) =>
                    set("dias_credito", e.target.value === "" ? null : Number(e.target.value))
                  }
                />
              </div>
              <div>
                <Label htmlFor={`${fieldId}-campo-20`}>Crédito disponible (MXN)</Label>
                <Input id={`${fieldId}-campo-20`}
                  type="number"
                  min={0}
                  step="0.01"
                  value={f.credito_disponible ?? ""}
                  onChange={(e) =>
                    set("credito_disponible", e.target.value === "" ? null : Number(e.target.value))
                  }
                />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Switch
                id={`${fieldId}-factura`}
                checked={!!f.requiere_factura}
                onCheckedChange={(v) => set("requiere_factura", v)}
              />
              <Label htmlFor={`${fieldId}-factura`}>Requiere factura</Label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex items-center gap-3">
                <Switch
                  id={`${fieldId}-iva`}
                  checked={!!f.retencion_iva}
                  onCheckedChange={(v) => set("retencion_iva", v)}
                />
                <Label htmlFor={`${fieldId}-iva`}>Retención IVA</Label>
                {f.retencion_iva && (
                  <Input
                    aria-label="Porcentaje de retención IVA"
                    type="number"
                    className="w-24"
                    placeholder="%"
                    value={f.retencion_iva_pct ?? ""}
                    onChange={(e) =>
                      set(
                        "retencion_iva_pct",
                        e.target.value === "" ? null : Number(e.target.value),
                      )
                    }
                  />
                )}
              </div>
              <div className="flex items-center gap-3">
                <Switch
                  id={`${fieldId}-isr`}
                  checked={!!f.retencion_isr}
                  onCheckedChange={(v) => set("retencion_isr", v)}
                />
                <Label htmlFor={`${fieldId}-isr`}>Retención ISR</Label>
                {f.retencion_isr && (
                  <Input
                    aria-label="Porcentaje de retención ISR"
                    type="number"
                    className="w-24"
                    placeholder="%"
                    value={f.retencion_isr_pct ?? ""}
                    onChange={(e) =>
                      set(
                        "retencion_isr_pct",
                        e.target.value === "" ? null : Number(e.target.value),
                      )
                    }
                  />
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <Label htmlFor={`${fieldId}-campo-21`}>Banco</Label>
                <Input id={`${fieldId}-campo-21`} value={f.banco ?? ""} onChange={(e) => set("banco", e.target.value)} />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor={`${fieldId}-campo-22`}>CLABE (18 dígitos)</Label>
                <Input id={`${fieldId}-campo-22`}
                  value={f.clabe ?? ""}
                  onChange={(e) => set("clabe", e.target.value.replace(/\D/g, ""))}
                  maxLength={18}
                  className="font-mono"
                />
              </div>
            </div>
            <div>
              <Label htmlFor={`${fieldId}-campo-23`}>Beneficiario</Label>
              <Input id={`${fieldId}-campo-23`}
                value={f.beneficiario ?? ""}
                onChange={(e) => set("beneficiario", e.target.value)}
              />
            </div>
            {showProveedor && (
              <>
                <div>
                  <Label htmlFor={`${fieldId}-campo-24`}>Categoría de productos / servicios</Label>
                  <Input id={`${fieldId}-campo-24`}
                    value={f.categoria_productos ?? ""}
                    onChange={(e) => set("categoria_productos", e.target.value)}
                    placeholder="Ej. Materiales eléctricos, herramienta…"
                  />
                </div>
                <div className="flex items-start gap-3">
                  <Switch
                    id={`${fieldId}-renta`}
                    checked={!!f.disponible_renta}
                    onCheckedChange={(v) => set("disponible_renta", v)}
                  />
                  <div>
                    <Label htmlFor={`${fieldId}-renta`}>Disponible para rentas</Label>
                    <p className="text-xs text-muted-foreground">
                      Si se activa, este proveedor podrá seleccionarse al cotizar rentas.
                    </p>
                  </div>
                </div>
              </>
            )}
          </Section>

          {showContratista && (
            <Section title="Contratista">
              <div>
                <Label htmlFor={`${fieldId}-campo-25`}>Tipo de trabajos que realiza</Label>
                <Input id={`${fieldId}-campo-25`}
                  value={f.tipo_trabajos ?? ""}
                  onChange={(e) => set("tipo_trabajos", e.target.value)}
                  placeholder="Ej. Albañilería, instalación eléctrica…"
                />
              </div>
              <div className="flex items-center gap-3">
                <Switch
                  id={`${fieldId}-garantia`}
                  checked={!!f.fondo_garantia}
                  onCheckedChange={(v) => set("fondo_garantia", v)}
                />
                <Label htmlFor={`${fieldId}-garantia`}>Fondo de garantía</Label>
                {f.fondo_garantia && (
                  <Input
                    aria-label="Porcentaje de fondo de garantía"
                    type="number"
                    className="w-24"
                    placeholder="%"
                    value={f.fondo_garantia_pct ?? ""}
                    onChange={(e) =>
                      set(
                        "fondo_garantia_pct",
                        e.target.value === "" ? null : Number(e.target.value),
                      )
                    }
                  />
                )}
              </div>
            </Section>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Cancelar
          </Button>
          <Button onClick={submit} disabled={pending} className="bg-primary hover:bg-primary/90">
            {pending ? "Guardando…" : isEdit ? "Guardar cambios" : "Crear"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
