-- =====================================================================
--  BASE DE DATOS: bd_tienda   (actualización)
--  Para una base creada antes de estos cambios:
--    1. Cada caja queda asignada a un empleado (caja.id_empleado).
--    2. Bloqueo temporal por intentos fallidos (usuarios.bloqueado_hasta).
--  Si la base se crea desde cero con Estructura_DB.sql no hace falta.
-- =====================================================================

USE bd_tienda;
SET NAMES utf8mb4;

ALTER TABLE caja
    ADD COLUMN id_empleado INT UNSIGNED NULL AFTER monto_dinero,
    ADD CONSTRAINT uq_caja_empleado UNIQUE (id_empleado),
    ADD CONSTRAINT fk_caja_empleado FOREIGN KEY (id_empleado)
        REFERENCES empleado (id_empleado)
        ON UPDATE CASCADE ON DELETE SET NULL;

UPDATE caja SET id_empleado = 2 WHERE id_caja = 1;
UPDATE caja SET id_empleado = 3 WHERE id_caja = 2;
UPDATE caja SET id_empleado = 4 WHERE id_caja = 3;

ALTER TABLE usuarios
    ADD COLUMN bloqueado_hasta DATETIME NULL AFTER intentos_fallidos;

UPDATE usuarios SET estado = 'activo', intentos_fallidos = 0 WHERE estado = 'bloqueado';
