"use client";
import type { RefObject } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Download, FileUp, Trash2 } from "lucide-react";
import { formatDate, type EstadoDoc } from "@/lib/format";

const ESTADO_STYLES: Record<EstadoDoc, string> = {
  ok: "bg-emerald-100 text-emerald-800 hover:bg-emerald-100",
  por_vencer: "bg-amber-100 text-amber-800 hover:bg-amber-100",
  vencido: "bg-rose-100 text-rose-800 hover:bg-rose-100",
  sin_documento: "bg-muted text-muted-foreground hover:bg-muted",
};
const ESTADO_LABEL: Record<EstadoDoc, string> = {
  ok: "Vigente",
  por_vencer: "Por vencer",
  vencido: "Vencido",
  sin_documento: "Sin documento",
};

export function DocumentoUploaderView({
  titulo,
  url,
  vencimiento,
  canEdit,
  conVencimiento,
  estado,
  fileRef,
  pendingVenc,
  saving,
  deleting,
  accept,
  fileLabel,
  onDownload,
  onDelete,
  onSubmit,
  onFileChange,
  onDateChange,
}: {
  titulo: string;
  url: string | null;
  vencimiento: string | null;
  canEdit: boolean;
  conVencimiento: boolean;
  estado: EstadoDoc;
  fileRef: RefObject<HTMLInputElement | null>;
  pendingVenc: string;
  saving: boolean;
  deleting: boolean;
  accept: string;
  fileLabel: string;
  onDownload: () => void;
  onDelete: () => void;
  onSubmit: () => void;
  onFileChange: (file: File | null) => void;
  onDateChange: (date: string) => void;
}) {
  return (
    <div className="border rounded-lg p-4 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h4 className="font-medium">{titulo}</h4>
          <p className="text-xs text-muted-foreground mt-0.5">
            {url
              ? conVencimiento
                ? `Vence: ${formatDate(vencimiento)}`
                : "Documento cargado"
              : "No se ha cargado"}
          </p>
        </div>
        <Badge className={ESTADO_STYLES[estado]} variant="secondary">
          {ESTADO_LABEL[estado]}
        </Badge>
      </div>

      {url && (
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={onDownload}>
            <Download className="size-4 mr-1" /> Descargar
          </Button>
          {canEdit && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onDelete}
              disabled={deleting}
              className="text-rose-600 hover:text-rose-700"
            >
              <Trash2 className="size-4 mr-1" /> Eliminar
            </Button>
          )}
        </div>
      )}

      {canEdit && (
        <div
          className={`grid ${conVencimiento ? "grid-cols-2" : "grid-cols-1"} gap-3 pt-2 border-t`}
        >
          <div>
            <Label className="text-xs">{fileLabel}</Label>
            <Input
              ref={fileRef}
              type="file"
              accept={accept}
              onChange={(e) => onFileChange(e.target.files?.[0] ?? null)}
            />
          </div>
          {conVencimiento && (
            <div>
              <Label className="text-xs">Fecha de vencimiento</Label>
              <Input
                type="date"
                value={pendingVenc}
                onChange={(e) => onDateChange(e.target.value)}
              />
            </div>
          )}
          <div className={conVencimiento ? "col-span-2" : ""}>
            <Button size="sm" onClick={onSubmit} disabled={saving}>
              <FileUp className="size-4 mr-1" />
              {saving ? "Guardando…" : url ? "Actualizar" : "Cargar"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
