-- Corrige el monto de las órdenes de cambio que eliminaron partidas completas.
--
-- Al eliminar una partida, la orden de cambio guarda la partida y todos sus
-- conceptos. El importe de la partida se restaba además del de sus conceptos,
-- así que el total de la orden (y el monto contratado de la obra) quedaba con
-- el importe contado dos veces. Una partida no tiene importe propio: su
-- eliminación ahora vale 0 y el importe se resta solo en los conceptos.

WITH ocs AS (
  SELECT id, obra_id, numero
  FROM public.obra_presupuestos
  WHERE tipo = 'adenda'
),
partidas_eliminadas AS (
  SELECT r.id
  FROM public.obra_presupuesto_renglones r
  JOIN ocs o ON o.id = r.presupuesto_id
  WHERE r.tipo_movimiento = 'eliminacion'
    AND r.importe_delta <> 0
    AND (
      -- Partida del presupuesto base
      EXISTS (
        SELECT 1
        FROM public.obra_presupuesto_renglones b
        JOIN public.obra_presupuestos pb ON pb.id = b.presupuesto_id
        WHERE pb.obra_id = o.obra_id
          AND pb.tipo = 'base'
          AND b.clave = r.clave
          AND b.es_grupo
      )
      OR (
        -- Partida agregada por una orden de cambio anterior, con conceptos debajo
        EXISTS (
          SELECT 1
          FROM public.obra_presupuesto_renglones a
          JOIN ocs oa ON oa.id = a.presupuesto_id
          WHERE oa.obra_id = o.obra_id
            AND oa.numero < o.numero
            AND a.tipo_movimiento = 'adicion'
            AND a.clave = r.clave
        )
        AND EXISTS (
          SELECT 1
          FROM public.obra_presupuesto_renglones h
          JOIN ocs oh ON oh.id = h.presupuesto_id
          WHERE oh.obra_id = o.obra_id
            AND h.tipo_movimiento = 'adicion'
            AND h.clave LIKE r.clave || '.%'
        )
      )
    )
)
UPDATE public.obra_presupuesto_renglones r
SET importe_delta = 0
FROM partidas_eliminadas p
WHERE r.id = p.id;

-- Recalcular el total de cada orden de cambio con sus movimientos.
UPDATE public.obra_presupuestos p
SET monto_total = COALESCE((
  SELECT SUM(r.importe_delta)
  FROM public.obra_presupuesto_renglones r
  WHERE r.presupuesto_id = p.id
    AND r.tipo_movimiento IN ('modificacion', 'adicion', 'eliminacion')
), 0)
WHERE p.tipo = 'adenda';

-- Recalcular el monto contratado: base más órdenes de cambio autorizadas.
UPDATE public.obras o
SET monto_contratado = COALESCE((
  SELECT SUM(p.monto_total)
  FROM public.obra_presupuestos p
  WHERE p.obra_id = o.id
    AND p.estatus = 'autorizado'
), 0)
WHERE EXISTS (
  SELECT 1 FROM public.obra_presupuestos p
  WHERE p.obra_id = o.id AND p.estatus = 'autorizado'
);
