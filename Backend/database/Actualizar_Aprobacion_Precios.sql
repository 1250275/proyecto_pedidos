-- =====================================================================
--  BASE DE DATOS: bd_tienda   (actualización sin borrar datos)
--  - El precio de compra del producto se toma de la última orden de
--    compra recibida, y el precio de venta se fija al aprobarla.
--  - Las órdenes de compra pasan por la aprobación del administrador
--    antes de recibirse (pendiente -> aprobada -> recibida).
--  Ejecutar una sola vez, después de Actualizar_Compras_Anulacion.sql.
-- =====================================================================

USE bd_tienda;

ALTER TABLE producto
    MODIFY precio_compra DECIMAL(10,2) NULL,
    MODIFY precio_venta  DECIMAL(10,2) NULL,
    ADD CONSTRAINT chk_producto_venta_positivo CHECK (precio_venta > 0);

ALTER TABLE orden_compra
    MODIFY estado ENUM('pendiente','aprobada','recibida','anulada') NOT NULL DEFAULT 'pendiente',
    ADD COLUMN fecha_aprobacion    DATETIME     NULL AFTER observaciones,
    ADD COLUMN id_empleado_aprueba INT UNSIGNED NULL AFTER fecha_aprobacion,
    ADD CONSTRAINT fk_oc_empleado_aprueba FOREIGN KEY (id_empleado_aprueba)
        REFERENCES empleado (id_empleado)
        ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE detalle_orden_compra
    ADD COLUMN precio_venta DECIMAL(10,2) NULL AFTER sub_total,
    ADD CONSTRAINT chk_doc_precio_venta CHECK (precio_venta > 0 AND precio_venta >= precio_compra);

-- Las órdenes ya recibidas se dan por aprobadas con el precio de venta vigente
UPDATE orden_compra
   SET fecha_aprobacion = fecha_creacion, id_empleado_aprueba = 1
 WHERE estado = 'recibida' AND fecha_aprobacion IS NULL;

UPDATE detalle_orden_compra d
  JOIN orden_compra o ON o.id_orden_compra = d.id_orden_compra
  JOIN producto p     ON p.id_producto = d.id_producto
   SET d.precio_venta = GREATEST(p.precio_venta, d.precio_compra)
 WHERE o.estado = 'recibida' AND d.precio_venta IS NULL;

ALTER TABLE orden_compra
    ADD CONSTRAINT chk_oc_aprobacion CHECK (estado NOT IN ('aprobada','recibida') OR fecha_aprobacion IS NOT NULL);
