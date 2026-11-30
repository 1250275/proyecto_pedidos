-- =====================================================================
--  BASE DE DATOS: bd_tienda   (solo estructura)
-- =====================================================================

DROP DATABASE IF EXISTS bd_tienda;
CREATE DATABASE bd_tienda
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE bd_tienda;
SET NAMES utf8mb4;

-- ---------------------------------------------------------------------
-- 1. EMPLEADO
-- ---------------------------------------------------------------------
CREATE TABLE empleado (
    id_empleado         INT UNSIGNED    NOT NULL AUTO_INCREMENT,
    nombre              VARCHAR(50)     NOT NULL,
    apellidos           VARCHAR(80)     NOT NULL,
    dni                 VARCHAR(15)     NOT NULL,
    email               VARCHAR(100)    NOT NULL,
    cargo               VARCHAR(50)     NOT NULL,
    fecha_ingreso       DATE            NOT NULL,
    fecha_nacimiento    DATE            NOT NULL,
    CONSTRAINT pk_empleado PRIMARY KEY (id_empleado),
    CONSTRAINT uq_empleado_dni   UNIQUE (dni),
    CONSTRAINT uq_empleado_email UNIQUE (email),
    CONSTRAINT chk_empleado_email  CHECK (email LIKE '%_@_%._%'),
    CONSTRAINT chk_empleado_fechas CHECK (fecha_ingreso > fecha_nacimiento)
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- 2. CAJA (caja registradora)   (Empleado 1 ── 1 Caja)
--    Cada caja se asigna a un empleado; el cajero solo vende en la suya
-- ---------------------------------------------------------------------
CREATE TABLE caja (
    id_caja         INT UNSIGNED    NOT NULL AUTO_INCREMENT,
    monto_dinero    DECIMAL(12,2)   NOT NULL DEFAULT 0.00,
    id_empleado     INT UNSIGNED    NULL,
    CONSTRAINT pk_caja PRIMARY KEY (id_caja),
    CONSTRAINT uq_caja_empleado UNIQUE (id_empleado),
    CONSTRAINT chk_caja_monto CHECK (monto_dinero >= 0),
    CONSTRAINT fk_caja_empleado FOREIGN KEY (id_empleado)
        REFERENCES empleado (id_empleado)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- 3. CLIENTE
-- ---------------------------------------------------------------------
CREATE TABLE cliente (
    dni_cliente         VARCHAR(15)     NOT NULL,
    nombre              VARCHAR(50)     NOT NULL,
    apellido            VARCHAR(80)     NOT NULL,
    telefono            VARCHAR(20)     NULL,
    email               VARCHAR(100)    NULL,
    direccion           VARCHAR(200)    NULL,
    fecha_nacimiento    DATE            NULL,
    CONSTRAINT pk_cliente PRIMARY KEY (dni_cliente),
    CONSTRAINT uq_cliente_email UNIQUE (email),
    CONSTRAINT chk_cliente_email CHECK (email IS NULL OR email LIKE '%_@_%._%')
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- 4. PRODUCTO
-- ---------------------------------------------------------------------
CREATE TABLE producto (
    id_producto     INT UNSIGNED    NOT NULL AUTO_INCREMENT,
    nombre          VARCHAR(100)    NOT NULL,
    marca           VARCHAR(50)     NULL,
    categoria       VARCHAR(50)     NOT NULL,
    precio_compra   DECIMAL(10,2)   NULL,                 -- costo de la última orden de compra recibida
    precio_venta    DECIMAL(10,2)   NULL,                 -- se fija al aprobar la orden de compra
    stock           INT UNSIGNED    NOT NULL DEFAULT 0,
    stock_limite    INT UNSIGNED    NOT NULL DEFAULT 0,   -- stock mínimo de alerta
    descripcion     TEXT            NULL,
    CONSTRAINT pk_producto PRIMARY KEY (id_producto),
    CONSTRAINT chk_producto_precio_compra CHECK (precio_compra >= 0),
    CONSTRAINT chk_producto_precio_venta  CHECK (precio_venta >= precio_compra),
    CONSTRAINT chk_producto_venta_positivo CHECK (precio_venta > 0)
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- 5. PROVEEDOR
-- ---------------------------------------------------------------------
CREATE TABLE proveedor (
    id_proveedor    INT UNSIGNED    NOT NULL AUTO_INCREMENT,
    nombre          VARCHAR(100)    NOT NULL,
    telefono        VARCHAR(20)     NULL,
    n_cuenta        VARCHAR(30)     NULL,
    email           VARCHAR(100)    NULL,
    CONSTRAINT pk_proveedor PRIMARY KEY (id_proveedor),
    CONSTRAINT uq_proveedor_email UNIQUE (email),
    CONSTRAINT chk_proveedor_email CHECK (email IS NULL OR email LIKE '%_@_%._%')
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- 6. PEDIDO
--    Cliente 1 ── N Pedido | Empleado 1 ── N Pedido | Caja 1 ── N Pedido
-- ---------------------------------------------------------------------
CREATE TABLE pedido (
    id_pedido       INT UNSIGNED    NOT NULL AUTO_INCREMENT,
    total           DECIMAL(12,2)   NOT NULL DEFAULT 0.00,
    fecha_hora      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    dni_cliente     VARCHAR(15)     NOT NULL,
    id_empleado     INT UNSIGNED    NOT NULL,
    id_caja       INT UNSIGNED    NOT NULL,
    CONSTRAINT pk_pedido PRIMARY KEY (id_pedido),
    CONSTRAINT chk_pedido_total CHECK (total >= 0),
    CONSTRAINT fk_pedido_cliente FOREIGN KEY (dni_cliente)
        REFERENCES cliente (dni_cliente)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_pedido_empleado FOREIGN KEY (id_empleado)
        REFERENCES empleado (id_empleado)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_pedido_caja FOREIGN KEY (id_caja)
        REFERENCES caja (id_caja)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- 7. COMPROBANTE   (Pedido 1 ── 1 Comprobante)
--    No se edita ni se elimina: solo se anula (devuelve stock y dinero)
-- ---------------------------------------------------------------------
CREATE TABLE comprobante (
    codigo_comprobante  VARCHAR(25)     NOT NULL,
    id_pedido           INT UNSIGNED    NOT NULL,
    estado              ENUM('emitido','anulado') NOT NULL DEFAULT 'emitido',
    fecha_anulacion     DATETIME        NULL,
    motivo_anulacion    VARCHAR(200)    NULL,
    id_empleado_anula   INT UNSIGNED    NULL,
    CONSTRAINT pk_comprobante PRIMARY KEY (codigo_comprobante),
    CONSTRAINT uq_comprobante_pedido UNIQUE (id_pedido),   -- garantiza 1 a 1
    CONSTRAINT chk_comprobante_anulacion CHECK (
        (estado = 'emitido' AND fecha_anulacion IS NULL AND motivo_anulacion IS NULL) OR
        (estado = 'anulado' AND fecha_anulacion IS NOT NULL AND motivo_anulacion IS NOT NULL)
    ),
    CONSTRAINT fk_comprobante_pedido FOREIGN KEY (id_pedido)
        REFERENCES pedido (id_pedido)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_comprobante_empleado_anula FOREIGN KEY (id_empleado_anula)
        REFERENCES empleado (id_empleado)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- 8. DETALLE_PEDIDO   (Pedido N ── M Producto)
-- ---------------------------------------------------------------------
CREATE TABLE detalle_pedido (
    id_pedido       INT UNSIGNED    NOT NULL,
    id_producto     INT UNSIGNED    NOT NULL,
    cantidad        INT UNSIGNED    NOT NULL,
    sub_total       DECIMAL(12,2)   NOT NULL,
    CONSTRAINT pk_detalle_pedido PRIMARY KEY (id_pedido, id_producto),
    CONSTRAINT chk_detalle_cantidad CHECK (cantidad > 0),
    CONSTRAINT chk_detalle_subtotal CHECK (sub_total >= 0),
    CONSTRAINT fk_detalle_pedido_pedido FOREIGN KEY (id_pedido)
        REFERENCES pedido (id_pedido)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_detalle_pedido_producto FOREIGN KEY (id_producto)
        REFERENCES producto (id_producto)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- 9. RECLAMO   (Cliente 1 ── N Reclamo | Empleado 1 ── N Reclamo)
-- ---------------------------------------------------------------------
CREATE TABLE reclamo (
    id_reclamo      INT UNSIGNED    NOT NULL AUTO_INCREMENT,
    observaciones   VARCHAR(500)    NOT NULL,
    tipo_reclamo    VARCHAR(50)     NOT NULL,
    dni_cliente     VARCHAR(15)     NOT NULL,
    id_empleado     INT UNSIGNED    NOT NULL,
    CONSTRAINT pk_reclamo PRIMARY KEY (id_reclamo),
    CONSTRAINT fk_reclamo_cliente FOREIGN KEY (dni_cliente)
        REFERENCES cliente (dni_cliente)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_reclamo_empleado FOREIGN KEY (id_empleado)
        REFERENCES empleado (id_empleado)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- 10. DETALLE_PROVEEDORES   (Producto N ── M Proveedor)
-- ---------------------------------------------------------------------
CREATE TABLE detalle_proveedores (
    id_producto         INT UNSIGNED    NOT NULL,
    id_proveedor        INT UNSIGNED    NOT NULL,
    precio_proveedor    DECIMAL(10,2)   NOT NULL,
    CONSTRAINT pk_detalle_proveedores PRIMARY KEY (id_producto, id_proveedor),
    CONSTRAINT chk_detprov_precio CHECK (precio_proveedor >= 0),
    CONSTRAINT fk_detprov_producto FOREIGN KEY (id_producto)
        REFERENCES producto (id_producto)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_detprov_proveedor FOREIGN KEY (id_proveedor)
        REFERENCES proveedor (id_proveedor)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- 11. USUARIOS   (Empleado 1 ── 1 Usuario)
--     Rol fijo (ENUM) validado también en el código (constants/roles.js)
-- ---------------------------------------------------------------------
CREATE TABLE usuarios (
    id_usuario          INT UNSIGNED        NOT NULL AUTO_INCREMENT,
    id_empleado         INT UNSIGNED        NOT NULL,
    nombre_usuario      VARCHAR(50)         NOT NULL,
    contrasena_hash     VARCHAR(255)        NOT NULL,   -- hash bcrypt, nunca texto plano
    rol                 ENUM('Administrador','Cajero','Bodeguero','Comprador') NOT NULL,
    estado              ENUM('activo','inactivo','bloqueado')      NOT NULL DEFAULT 'activo',
    intentos_fallidos   TINYINT UNSIGNED    NOT NULL DEFAULT 0,
    bloqueado_hasta     DATETIME            NULL,       -- bloqueo temporal por intentos fallidos
    ultimo_acceso       DATETIME            NULL,
    fecha_creacion      DATETIME            NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_usuarios PRIMARY KEY (id_usuario),
    CONSTRAINT uq_usuarios_nombre   UNIQUE (nombre_usuario),
    CONSTRAINT uq_usuarios_empleado UNIQUE (id_empleado),   -- garantiza 1 a 1
    CONSTRAINT fk_usuarios_empleado FOREIGN KEY (id_empleado)
        REFERENCES empleado (id_empleado)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- 12. ORDEN_COMPRA   (Proveedor 1 ── N Orden de compra)
--     pendiente -> aprobada (el administrador revisa los precios de venta)
--     aprobada -> recibida (suma el stock y aplica costo y precio de venta)
--     pendiente/aprobada/recibida -> anulada
-- ---------------------------------------------------------------------
CREATE TABLE orden_compra (
    id_orden_compra     INT UNSIGNED    NOT NULL AUTO_INCREMENT,
    id_proveedor        INT UNSIGNED    NOT NULL,
    id_empleado         INT UNSIGNED    NOT NULL,   -- quien la registró
    fecha_creacion      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    estado              ENUM('pendiente','aprobada','recibida','anulada') NOT NULL DEFAULT 'pendiente',
    total               DECIMAL(12,2)   NOT NULL DEFAULT 0.00,
    observaciones       VARCHAR(300)    NULL,
    fecha_aprobacion    DATETIME        NULL,
    id_empleado_aprueba INT UNSIGNED    NULL,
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
    CONSTRAINT chk_oc_aprobacion CHECK (estado NOT IN ('aprobada','recibida') OR fecha_aprobacion IS NOT NULL),
    CONSTRAINT fk_oc_proveedor FOREIGN KEY (id_proveedor)
        REFERENCES proveedor (id_proveedor)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_oc_empleado FOREIGN KEY (id_empleado)
        REFERENCES empleado (id_empleado)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_oc_empleado_aprueba FOREIGN KEY (id_empleado_aprueba)
        REFERENCES empleado (id_empleado)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_oc_empleado_recibe FOREIGN KEY (id_empleado_recibe)
        REFERENCES empleado (id_empleado)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- 13. DETALLE_ORDEN_COMPRA   (Orden de compra N ── M Producto)
-- ---------------------------------------------------------------------
CREATE TABLE detalle_orden_compra (
    id_orden_compra     INT UNSIGNED    NOT NULL,
    id_producto         INT UNSIGNED    NOT NULL,
    cantidad            INT UNSIGNED    NOT NULL,
    precio_compra       DECIMAL(10,2)   NOT NULL,
    sub_total           DECIMAL(12,2)   NOT NULL,
    precio_venta        DECIMAL(10,2)   NULL,   -- precio de venta aprobado; se aplica al recibir
    CONSTRAINT pk_detalle_orden_compra PRIMARY KEY (id_orden_compra, id_producto),
    CONSTRAINT chk_doc_cantidad CHECK (cantidad > 0),
    CONSTRAINT chk_doc_precio   CHECK (precio_compra >= 0),
    CONSTRAINT chk_doc_subtotal CHECK (sub_total >= 0),
    CONSTRAINT chk_doc_precio_venta CHECK (precio_venta > 0 AND precio_venta >= precio_compra),
    CONSTRAINT fk_doc_orden FOREIGN KEY (id_orden_compra)
        REFERENCES orden_compra (id_orden_compra)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_doc_producto FOREIGN KEY (id_producto)
        REFERENCES producto (id_producto)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- Índices de apoyo para búsquedas frecuentes
-- ---------------------------------------------------------------------
CREATE INDEX idx_pedido_fecha       ON pedido (fecha_hora);
CREATE INDEX idx_producto_nombre    ON producto (nombre);
CREATE INDEX idx_producto_categoria ON producto (categoria);
CREATE INDEX idx_cliente_apellido   ON cliente (apellido);
CREATE INDEX idx_oc_fecha           ON orden_compra (fecha_creacion);