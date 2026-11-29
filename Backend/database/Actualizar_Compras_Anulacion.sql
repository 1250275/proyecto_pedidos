-- =====================================================================
--  BASE DE DATOS: bd_tienda   (actualización sin borrar datos)
--  - Órdenes de compra a proveedores (ingreso de productos al inventario)
--  - Anulación de comprobantes (no se editan ni se eliminan)
--  - Ningún registro relacionado con otro se puede eliminar (RESTRICT)
--  - Rol Comprador (encargado de las órdenes de compra) y su usuario de prueba
--  Ejecutar una sola vez sobre una base creada antes de estos cambios.
-- =====================================================================

USE bd_tienda;
SET NAMES utf8mb4;

-- ---------------------------------------------------------------------
-- Rol Comprador
-- ---------------------------------------------------------------------
ALTER TABLE usuarios
    MODIFY rol ENUM('Administrador','Cajero','Bodeguero','Comprador') NOT NULL;

START TRANSACTION;

INSERT INTO empleado (id_empleado, nombre, apellidos, dni, email, cargo, fecha_ingreso, fecha_nacimiento) VALUES
(6, 'Patricia', 'Suazo Medina', '0801199366666', 'patricia.suazo@tienda.hn', 'Comprador', '2024-04-15', '1993-04-18');

-- Credencial de prueba: psuazo / Compras01*   (Comprador)
INSERT INTO usuarios (id_usuario, id_empleado, nombre_usuario, contrasena_hash, rol, estado) VALUES
(6, 6, 'psuazo', '$2b$10$n3yNdU0hMc3piqdhUsgG2ekhGJY/TfPaUmRy2Ry6I2l4CqyDydimC', 'Comprador', 'activo');

COMMIT;

-- ---------------------------------------------------------------------
-- Comprobante: estado y datos de la anulación
-- ---------------------------------------------------------------------
ALTER TABLE comprobante
    ADD COLUMN estado            ENUM('emitido','anulado') NOT NULL DEFAULT 'emitido' AFTER id_pedido,
    ADD COLUMN fecha_anulacion   DATETIME     NULL AFTER estado,
    ADD COLUMN motivo_anulacion  VARCHAR(200) NULL AFTER fecha_anulacion,
    ADD COLUMN id_empleado_anula INT UNSIGNED NULL AFTER motivo_anulacion,
    ADD CONSTRAINT chk_comprobante_anulacion CHECK (
        (estado = 'emitido' AND fecha_anulacion IS NULL AND motivo_anulacion IS NULL) OR
        (estado = 'anulado' AND fecha_anulacion IS NOT NULL AND motivo_anulacion IS NOT NULL)
    ),
    ADD CONSTRAINT fk_comprobante_empleado_anula FOREIGN KEY (id_empleado_anula)
        REFERENCES empleado (id_empleado)
        ON UPDATE CASCADE ON DELETE RESTRICT;

-- ---------------------------------------------------------------------
-- Llaves foráneas: de CASCADE / SET NULL a RESTRICT
-- ---------------------------------------------------------------------
ALTER TABLE caja DROP FOREIGN KEY fk_caja_empleado;
ALTER TABLE caja ADD CONSTRAINT fk_caja_empleado FOREIGN KEY (id_empleado)
    REFERENCES empleado (id_empleado)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE detalle_pedido DROP FOREIGN KEY fk_detalle_pedido_pedido;
ALTER TABLE detalle_pedido ADD CONSTRAINT fk_detalle_pedido_pedido FOREIGN KEY (id_pedido)
    REFERENCES pedido (id_pedido)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE detalle_proveedores DROP FOREIGN KEY fk_detprov_producto;
ALTER TABLE detalle_proveedores DROP FOREIGN KEY fk_detprov_proveedor;
ALTER TABLE detalle_proveedores
    ADD CONSTRAINT fk_detprov_producto FOREIGN KEY (id_producto)
        REFERENCES producto (id_producto)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    ADD CONSTRAINT fk_detprov_proveedor FOREIGN KEY (id_proveedor)
        REFERENCES proveedor (id_proveedor)
        ON UPDATE CASCADE ON DELETE RESTRICT;

-- ---------------------------------------------------------------------
-- 12. ORDEN_COMPRA y 13. DETALLE_ORDEN_COMPRA
-- ---------------------------------------------------------------------
CREATE TABLE orden_compra (
    id_orden_compra     INT UNSIGNED    NOT NULL AUTO_INCREMENT,
    id_proveedor        INT UNSIGNED    NOT NULL,
    id_empleado         INT UNSIGNED    NOT NULL,
    fecha_creacion      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    estado              ENUM('pendiente','recibida','anulada') NOT NULL DEFAULT 'pendiente',
    total               DECIMAL(12,2)   NOT NULL DEFAULT 0.00,
    observaciones       VARCHAR(300)    NULL,
    fecha_recepcion     DATETIME        NULL,
    id_empleado_recibe  INT UNSIGNED    NULL,
    fecha_anulacion     DATETIME        NULL,
    motivo_anulacion    VARCHAR(200)    NULL,
    CONSTRAINT pk_orden_compra PRIMARY KEY (id_orden_compra),
    CONSTRAINT chk_oc_total CHECK (total >= 0),
    CONSTRAINT chk_oc_anulacion CHECK (
        (estado = 'anulada') = (fecha_anulacion IS NOT NULL AND motivo_anulacion IS NOT NULL)
    ),
    CONSTRAINT chk_oc_recepcion CHECK (estado <> 'recibida' OR fecha_recepcion IS NOT NULL),
    CONSTRAINT fk_oc_proveedor FOREIGN KEY (id_proveedor)
        REFERENCES proveedor (id_proveedor)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_oc_empleado FOREIGN KEY (id_empleado)
        REFERENCES empleado (id_empleado)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_oc_empleado_recibe FOREIGN KEY (id_empleado_recibe)
        REFERENCES empleado (id_empleado)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE = InnoDB;

CREATE TABLE detalle_orden_compra (
    id_orden_compra     INT UNSIGNED    NOT NULL,
    id_producto         INT UNSIGNED    NOT NULL,
    cantidad            INT UNSIGNED    NOT NULL,
    precio_compra       DECIMAL(10,2)   NOT NULL,
    sub_total           DECIMAL(12,2)   NOT NULL,
    CONSTRAINT pk_detalle_orden_compra PRIMARY KEY (id_orden_compra, id_producto),
    CONSTRAINT chk_doc_cantidad CHECK (cantidad > 0),
    CONSTRAINT chk_doc_precio   CHECK (precio_compra >= 0),
    CONSTRAINT chk_doc_subtotal CHECK (sub_total >= 0),
    CONSTRAINT fk_doc_orden FOREIGN KEY (id_orden_compra)
        REFERENCES orden_compra (id_orden_compra)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_doc_producto FOREIGN KEY (id_producto)
        REFERENCES producto (id_producto)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE = InnoDB;

CREATE INDEX idx_oc_fecha ON orden_compra (fecha_creacion);

-- ---------------------------------------------------------------------
-- Datos de prueba de órdenes de compra
-- ---------------------------------------------------------------------
START TRANSACTION;

INSERT INTO orden_compra (id_orden_compra, id_proveedor, id_empleado, fecha_creacion, estado, total, observaciones, fecha_recepcion, id_empleado_recibe) VALUES
(1, 1, 6, '2026-11-02 09:00:00', 'recibida',  9330.00, 'Reabastecimiento de granos y abarrotes', '2026-11-04 10:30:00', 5),
(2, 4, 1, '2026-11-10 08:15:00', 'recibida',  2604.00, 'Lácteos y bebidas',                      '2026-11-11 14:00:00', 5),
(3, 3, 6, '2026-11-25 11:00:00', 'pendiente', 3348.00, 'Pedido semanal',                         NULL,                  NULL);

INSERT INTO detalle_orden_compra (id_orden_compra, id_producto, cantidad, precio_compra, sub_total) VALUES
(1, 1, 50, 85.00, 4250.00),
(1, 2, 60, 38.00, 2280.00),
(1, 4, 40, 70.00, 2800.00),
(2, 6, 48, 28.00, 1344.00),
(2, 9, 36, 35.00, 1260.00),
(3, 3, 24, 62.00, 1488.00),
(3, 7, 50, 18.00,  900.00),
(3, 10, 30, 32.00, 960.00);

COMMIT;
