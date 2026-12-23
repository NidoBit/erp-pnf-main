import { TableCell, TableRow } from "@/components/ui/table";
import { formatMXN } from "@/lib/format";

/** Cierre de la tabla de una orden: subtotal e IVA. Sin IVA no muestra nada. */
export function RenglonesIva({
  subtotal,
  iva,
  columnas,
}: {
  subtotal: number;
  iva: number;
  /** Columnas que ocupa la etiqueta, antes de la del importe. */
  columnas: number;
}) {
  if (!iva) return null;
  return (
    <>
      <TableRow>
        <TableCell colSpan={columnas} className="text-right text-muted-foreground">
          Subtotal
        </TableCell>
        <TableCell className="text-right tabular-nums">{formatMXN(subtotal)}</TableCell>
      </TableRow>
      <TableRow>
        <TableCell colSpan={columnas} className="text-right text-muted-foreground">
          IVA (16%)
        </TableCell>
        <TableCell className="text-right tabular-nums">{formatMXN(iva)}</TableCell>
      </TableRow>
    </>
  );
}
