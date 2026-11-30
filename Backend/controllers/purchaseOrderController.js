const { HttpError, isPositiveInteger, runTransaction } = require('../utils/transaction');
const ROLES = require('../constants/roles');
const { MARGEN_MINIMO, precioSugerido } = require('../constants/pricing');

const controller = {};

const MIN_REASON_LENGTH = 5;

const selectOrders =
    "select o.*, pr.nombre as nombre_proveedor, " +
    "concat(e.nombre, ' ', e.apellidos) as nombre_empleado, " +
    "concat(ea.nombre, ' ', ea.apellidos) as nombre_empleado_aprueba, " +
    "concat(er.nombre, ' ', er.apellidos) as nombre_empleado_recibe, " +
    "(select count(*) from detalle_orden_compra d where d.id_orden_compra = o.id_orden_compra) as productos, " +
    "(select coalesce(sum(d.cantidad), 0) from detalle_orden_compra d where d.id_orden_compra = o.id_orden_compra) as unidades " +
    "from orden_compra o " +
    "join proveedor pr on pr.id_proveedor = o.id_proveedor " +
    "join empleado e on e.id_empleado = o.id_empleado " +
    "left join empleado ea on ea.id_empleado = o.id_empleado_aprueba " +
    "left join empleado er on er.id_empleado = o.id_empleado_recibe";

const selectLines =
    'select d.id_producto, p.nombre, p.marca, p.stock, d.cantidad, d.precio_compra, d.sub_total, d.precio_venta, ' +
    'p.precio_compra as costo_actual, p.precio_venta as venta_actual ' +
    'from detalle_orden_compra d join producto p on p.id_producto = d.id_producto ' +
    'where d.id_orden_compra = ? order by p.nombre';

const isValidPrice = (value) => value !== '' && value !== null && Number.isFinite(Number(value)) && Number(value) >= 0;

const employeeOf = async (db, userId) => {
    const [employees] = await db.query('select id_empleado from usuarios where id_usuario = ?', [userId]);
    if (employees.length === 0) throw new HttpError(400, "El usuario no tiene un empleado asociado");
    return employees[0].id_empleado;
};

// Valida el cuerpo de la orden (proveedor y productos) antes de abrir la transacción
const readBody = (body) => {
    const { id_proveedor, productos } = body;
    const observaciones = typeof body.observaciones === 'string' && body.observaciones.trim() !== ''
        ? body.observaciones.trim()
        : null;
    if (!isPositiveInteger(id_proveedor)) throw new HttpError(400, "Debe enviar id_proveedor");
    if (observaciones && observaciones.length > 300) throw new HttpError(400, "Las observaciones admiten máximo 300 caracteres");
    if (!Array.isArray(productos) || productos.length === 0) {
        throw new HttpError(400, "La orden de compra debe tener al menos un producto");
    }
    const items = new Map();
    for (const item of productos) {
        if (!isPositiveInteger(item?.id_producto) || !isPositiveInteger(item?.cantidad)) {
            throw new HttpError(400, "Cada producto debe tener id_producto y una cantidad entera mayor que 0");
        }
        if (item.precio_compra !== undefined && !isValidPrice(item.precio_compra)) {
            throw new HttpError(400, "El precio de compra debe ser un número mayor o igual que 0");
        }
        const id = Number(item.id_producto);
        if (items.has(id)) throw new HttpError(400, "Un producto no puede repetirse en la misma orden");
        items.set(id, {
            cantidad: Number(item.cantidad),
            precio: item.precio_compra === undefined ? null : Number(item.precio_compra)
        });
    }
    return { id_proveedor: Number(id_proveedor), observaciones, items };
};

// Comprueba que el proveedor venda cada producto y calcula subtotales y total en el servidor
const buildLines = async (db, { id_proveedor, items }) => {
    const [suppliers] = await db.query('select nombre from proveedor where id_proveedor = ?', [id_proveedor]);
    if (suppliers.length === 0) throw new HttpError(400, "Proveedor no encontrado");

    const ids = [...items.keys()];
    const [offers] = await db.query(
        'select p.id_producto, p.nombre, dp.precio_proveedor from producto p ' +
        'left join detalle_proveedores dp on dp.id_producto = p.id_producto and dp.id_proveedor = ? ' +
        'where p.id_producto in (?)',
        [id_proveedor, ids]
    );
    const lines = ids.map((id) => {
        const offer = offers.find((o) => o.id_producto === id);
        if (!offer) throw new HttpError(404, `Producto ${id} no encontrado`);
        if (offer.precio_proveedor === null) {
            throw new HttpError(400, `${suppliers[0].nombre} no vende ${offer.nombre}. Asócielo primero en Detalle de proveedores.`);
        }
        const { cantidad, precio } = items.get(id);
        const precio_compra = (precio ?? Number(offer.precio_proveedor)).toFixed(2);
        return { id_producto: id, cantidad, precio_compra, sub_total: (Number(precio_compra) * cantidad).toFixed(2) };
    });
    const total = lines.reduce((sum, l) => sum + Number(l.sub_total), 0).toFixed(2);
    return { lines, total };
};

const insertLines = (db, orderId, lines) => db.query(
    'insert into detalle_orden_compra (id_orden_compra, id_producto, cantidad, precio_compra, sub_total) values ?',
    [lines.map((l) => [orderId, l.id_producto, l.cantidad, l.precio_compra, l.sub_total])]
);

const lockOrder = async (db, id) => {
    const [orders] = await db.query('select estado from orden_compra where id_orden_compra = ? for update', [id]);
    if (orders.length === 0) throw new HttpError(404, "Registro no encontrado");
    return orders[0];
};

const withBody = (req, res, work) => {
    let data;
    try {
        data = readBody(req.body);
    } catch (err) {
        return res.status(err.status).json({ message: err.message });
    }
    runTransaction(req, res, (db) => work(db, data));
};

// Listar todos los registros
controller.list = (req, res) => {
    req.getConnection((error, conn) => {
        if (error) return res.status(500).json(error);
        conn.query(selectOrders + ' order by o.id_orden_compra desc', (err, orders) => {
            if (err) return res.status(500).json(err);
            res.json(orders);
        });
    });
};

// Obtener una orden con sus productos
controller.edit = (req, res) => {
    const { id } = req.params;
    req.getConnection(async (error, conn) => {
        if (error) return res.status(500).json(error);
        try {
            const db = conn.promise();
            const [orders] = await db.query(selectOrders + ' where o.id_orden_compra = ?', [id]);
            if (orders.length === 0) return res.status(404).json({ message: "Registro no encontrado" });
            const [lines] = await db.query(selectLines, [id]);
            res.json({ ...orders[0], detalle: lines.map((l) => ({ ...l, precio_sugerido: precioSugerido(l.precio_compra).toFixed(2) })) });
        } catch (err) {
            res.status(500).json(err);
        }
    });
};

// Registrar una orden de compra (queda pendiente: todavía no suma stock)
controller.save = (req, res) => withBody(req, res, async (db, data) => {
    const { lines, total } = await buildLines(db, data);
    const id_empleado = await employeeOf(db, req.user.id_usuario);
    const [result] = await db.query('insert into orden_compra set ?', [{
        id_proveedor: data.id_proveedor, id_empleado, total, observaciones: data.observaciones
    }]);
    await insertLines(db, result.insertId, lines);
    return { message: "Orden de compra registrada", id: result.insertId, total };
});

// Modificar una orden pendiente (proveedor, observaciones y productos)
controller.update = (req, res) => withBody(req, res, async (db, data) => {
    const { id } = req.params;
    const order = await lockOrder(db, id);
    if (order.estado !== 'pendiente') throw new HttpError(400, `Solo se modifican órdenes pendientes (esta está ${order.estado})`);
    const { lines, total } = await buildLines(db, data);
    await db.query('update orden_compra set id_proveedor = ?, observaciones = ?, total = ? where id_orden_compra = ?',
        [data.id_proveedor, data.observaciones, total, id]);
    await db.query('delete from detalle_orden_compra where id_orden_compra = ?', [id]);
    await insertLines(db, id, lines);
    return { message: "Registro Actualizado", total };
});

// Aprobar una orden pendiente fijando el precio de venta de cada producto (se aplica al recibir).
// Si no se envía el precio de un producto, se conserva el actual o, si no tiene o su margen queda bajo el mínimo, el sugerido.
controller.approve = (req, res) => {
    const { id } = req.params;
    const precios = new Map();
    for (const item of Array.isArray(req.body.precios) ? req.body.precios : []) {
        const valor = Number(item?.precio_venta);
        if (!isPositiveInteger(item?.id_producto) || !Number.isFinite(valor) || valor <= 0) {
            return res.status(400).json({ message: "Cada precio debe tener id_producto y un precio_venta mayor que 0" });
        }
        precios.set(Number(item.id_producto), Math.round(valor * 100) / 100);
    }

    runTransaction(req, res, async (db) => {
        const order = await lockOrder(db, id);
        if (order.estado !== 'pendiente') throw new HttpError(400, `Solo se aprueban órdenes pendientes (esta está ${order.estado})`);
        const [lines] = await db.query(
            'select d.id_producto, d.precio_compra, p.nombre, p.precio_venta from detalle_orden_compra d ' +
            'join producto p on p.id_producto = d.id_producto where d.id_orden_compra = ?',
            [id]
        );
        const extra = [...precios.keys()].find((pid) => !lines.some((l) => l.id_producto === pid));
        if (extra) throw new HttpError(400, `El producto ${extra} no está en esta orden`);

        for (const line of lines) {
            const costo = Number(line.precio_compra);
            const actual = line.precio_venta === null ? null : Number(line.precio_venta);
            const precio = precios.get(line.id_producto) ?? (actual !== null && actual >= costo * (1 + MARGEN_MINIMO) ? actual : precioSugerido(costo));
            if (precio < costo) {
                throw new HttpError(400, `El precio de venta de ${line.nombre} (L ${precio.toFixed(2)}) no puede ser menor que su costo (L ${costo.toFixed(2)})`);
            }
            await db.query('update detalle_orden_compra set precio_venta = ? where id_orden_compra = ? and id_producto = ?',
                [precio.toFixed(2), id, line.id_producto]);
        }
        const id_empleado = await employeeOf(db, req.user.id_usuario);
        await db.query(
            "update orden_compra set estado = 'aprobada', fecha_aprobacion = now(), id_empleado_aprueba = ? where id_orden_compra = ?",
            [id_empleado, id]
        );
        return { message: "Orden de compra aprobada", productos: lines.length };
    });
};

// Recibir la mercadería: suma el stock y aplica el costo de esta orden y el precio de venta aprobado
controller.receive = (req, res) => {
    const { id } = req.params;
    runTransaction(req, res, async (db) => {
        const order = await lockOrder(db, id);
        if (order.estado === 'pendiente') throw new HttpError(400, "La orden todavía no está aprobada por el administrador");
        if (order.estado !== 'aprobada') throw new HttpError(400, `La orden no está por recibir (está ${order.estado})`);
        const id_empleado = await employeeOf(db, req.user.id_usuario);
        const [lines] = await db.query(
            'select d.id_producto, d.cantidad, d.precio_compra, d.precio_venta from detalle_orden_compra d ' +
            'join producto p on p.id_producto = d.id_producto where d.id_orden_compra = ? order by d.id_producto for update',
            [id]
        );
        for (const line of lines) {
            await db.query('update producto set stock = stock + ?, precio_compra = ?, precio_venta = ? where id_producto = ?',
                [line.cantidad, line.precio_compra, line.precio_venta, line.id_producto]);
        }
        await db.query(
            "update orden_compra set estado = 'recibida', fecha_recepcion = now(), id_empleado_recibe = ? where id_orden_compra = ?",
            [id_empleado, id]
        );
        return {
            message: "Mercadería recibida",
            productos: lines.length,
            unidades: lines.reduce((s, l) => s + l.cantidad, 0)
        };
    });
};

// Anular una orden pendiente o aprobada. Si ya se había recibido, retira del stock lo que ingresó (solo el administrador).
controller.void = (req, res) => {
    const { id } = req.params;
    const motivo = typeof req.body.motivo === 'string' ? req.body.motivo.trim() : '';
    if (motivo.length < MIN_REASON_LENGTH || motivo.length > 200) {
        return res.status(400).json({ message: `Debe indicar el motivo de la anulación (entre ${MIN_REASON_LENGTH} y 200 caracteres)` });
    }

    runTransaction(req, res, async (db) => {
        const order = await lockOrder(db, id);
        if (order.estado === 'anulada') throw new HttpError(400, "La orden de compra ya está anulada");

        if (order.estado === 'recibida') {
            if (req.user.rol !== ROLES.ADMIN) {
                throw new HttpError(403, "Solo el administrador puede anular una orden ya recibida");
            }
            const [lines] = await db.query(
                'select p.id_producto, p.nombre, p.stock, d.cantidad from detalle_orden_compra d ' +
                'join producto p on p.id_producto = d.id_producto where d.id_orden_compra = ? order by p.id_producto for update',
                [id]
            );
            const short = lines.find((l) => l.stock < l.cantidad);
            if (short) {
                throw new HttpError(400, `No se puede anular: de ${short.nombre} ingresaron ${short.cantidad} unidades y solo quedan ${short.stock} en stock`);
            }
            for (const line of lines) {
                await db.query('update producto set stock = stock - ? where id_producto = ?', [line.cantidad, line.id_producto]);
            }
        }

        await db.query(
            "update orden_compra set estado = 'anulada', fecha_anulacion = now(), motivo_anulacion = ? where id_orden_compra = ?",
            [motivo, id]
        );
        return { message: "Orden de compra anulada", stock_revertido: order.estado === 'recibida' };
    });
};

module.exports = controller;
