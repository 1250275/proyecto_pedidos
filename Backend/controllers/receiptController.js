const { HttpError, runTransaction } = require('../utils/transaction');
const { adjustDrawer } = require('../utils/drawer');

const controller = {};

const MIN_REASON_LENGTH = 5;

const selectReceipts =
    "select c.codigo_comprobante, c.id_pedido, c.estado, c.fecha_anulacion, c.motivo_anulacion, c.id_empleado_anula, " +
    "concat(e.nombre, ' ', e.apellidos) as nombre_empleado_anula " +
    "from comprobante c left join empleado e on e.id_empleado = c.id_empleado_anula";

// Listar todos los registros
controller.list = (req, res) => {
    req.getConnection((error, conn) => {
        if (error) return res.status(500).json(error);
        conn.query(selectReceipts + ' order by c.codigo_comprobante', (err, receipts) => {
            if (err) return res.status(500).json(err);
            res.json(receipts);
        });
    });
};

// Obtener un registro por su id
controller.edit = (req, res) => {
    const { id } = req.params;
    req.getConnection((error, conn) => {
        if (error) return res.status(500).json(error);
        conn.query(selectReceipts + ' where c.codigo_comprobante = ?', [id], (err, receipt) => {
            if (err) return res.status(500).json(err);
            if (receipt.length === 0) return res.status(404).json({ message: "Registro no encontrado" });
            res.json(receipt[0]);
        });
    });
};

// Anular un comprobante: devuelve los productos al inventario y resta el total de la caja.
// El comprobante y su pedido se conservan como historial (no se editan ni se eliminan).
controller.void = (req, res) => {
    const { id } = req.params;
    const motivo = typeof req.body.motivo === 'string' ? req.body.motivo.trim() : '';
    if (motivo.length < MIN_REASON_LENGTH || motivo.length > 200) {
        return res.status(400).json({ message: `Debe indicar el motivo de la anulación (entre ${MIN_REASON_LENGTH} y 200 caracteres)` });
    }

    runTransaction(req, res, async (db) => {
        const [receipts] = await db.query(
            'select id_pedido, estado from comprobante where codigo_comprobante = ? for update',
            [id]
        );
        if (receipts.length === 0) throw new HttpError(404, "Registro no encontrado");
        if (receipts[0].estado === 'anulado') throw new HttpError(400, "El comprobante ya está anulado");
        const { id_pedido } = receipts[0];

        const [orders] = await db.query('select total, id_caja from pedido where id_pedido = ? for update', [id_pedido]);
        const [employees] = await db.query('select id_empleado from usuarios where id_usuario = ?', [req.user.id_usuario]);

        await db.query(
            'update producto p join detalle_pedido d on d.id_producto = p.id_producto ' +
            'set p.stock = p.stock + d.cantidad where d.id_pedido = ?',
            [id_pedido]
        );
        await adjustDrawer(db, orders[0].id_caja, -orders[0].total);
        await db.query(
            "update comprobante set estado = 'anulado', fecha_anulacion = now(), motivo_anulacion = ?, id_empleado_anula = ? " +
            'where codigo_comprobante = ?',
            [motivo, employees[0]?.id_empleado ?? null, id]
        );

        const [units] = await db.query(
            'select coalesce(sum(cantidad), 0) as unidades from detalle_pedido where id_pedido = ?',
            [id_pedido]
        );
        return {
            message: "Comprobante anulado",
            codigo_comprobante: id,
            id_pedido,
            unidades_devueltas: Number(units[0].unidades),
            monto_devuelto: orders[0].total,
            id_caja: orders[0].id_caja
        };
    });
};

module.exports = controller;
