const { HttpError, runTransaction } = require('./transaction');

const ref = (table, column, singular, plural) => ({ table, column, singular, plural });

// Tablas que usan cada registro: si alguna lo usa, no se puede eliminar
const REFERENCES = {
    cliente: [
        ref('pedido', 'dni_cliente', 'pedido', 'pedidos'),
        ref('reclamo', 'dni_cliente', 'reclamo', 'reclamos')
    ],
    empleado: [
        ref('usuarios', 'id_empleado', 'usuario', 'usuarios'),
        ref('caja', 'id_empleado', 'caja asignada', 'cajas asignadas'),
        ref('pedido', 'id_empleado', 'pedido', 'pedidos'),
        ref('reclamo', 'id_empleado', 'reclamo', 'reclamos'),
        ref('comprobante', 'id_empleado_anula', 'comprobante anulado', 'comprobantes anulados'),
        ref('orden_compra', 'id_empleado', 'orden de compra registrada', 'órdenes de compra registradas'),
        ref('orden_compra', 'id_empleado_aprueba', 'orden de compra aprobada', 'órdenes de compra aprobadas'),
        ref('orden_compra', 'id_empleado_recibe', 'orden de compra recibida', 'órdenes de compra recibidas')
    ],
    caja: [
        ref('pedido', 'id_caja', 'pedido', 'pedidos')
    ],
    producto: [
        ref('detalle_pedido', 'id_producto', 'pedido', 'pedidos'),
        ref('detalle_orden_compra', 'id_producto', 'orden de compra', 'órdenes de compra'),
        ref('detalle_proveedores', 'id_producto', 'proveedor asociado', 'proveedores asociados')
    ],
    proveedor: [
        ref('orden_compra', 'id_proveedor', 'orden de compra', 'órdenes de compra'),
        ref('detalle_proveedores', 'id_proveedor', 'producto asociado', 'productos asociados')
    ]
};

const joinList = (items) => items.length === 1 ? items[0] : items.slice(0, -1).join(', ') + ' y ' + items[items.length - 1];

// Elimina un registro solo si ninguna otra tabla lo usa; si lo usan, responde 409 con el detalle
const deleteIfUnused = (req, res, { table, key, label }) => {
    const { id } = req.params;
    runTransaction(req, res, async (db) => {
        const [rows] = await db.query('select 1 from ?? where ?? = ? for update', [table, key, id]);
        if (rows.length === 0) throw new HttpError(404, "Registro no encontrado");

        const linked = [];
        for (const r of REFERENCES[table] || []) {
            const [[{ total }]] = await db.query('select count(*) as total from ?? where ?? = ?', [r.table, r.column, id]);
            if (total > 0) linked.push(`${total} ${total === 1 ? r.singular : r.plural}`);
        }
        if (linked.length > 0) {
            throw new HttpError(409, `No se puede eliminar ${label} porque tiene ${joinList(linked)}.`);
        }

        await db.query('delete from ?? where ?? = ?', [table, key, id]);
        return { message: "Registro Eliminado" };
    });
};

module.exports = { REFERENCES, deleteIfUnused };
