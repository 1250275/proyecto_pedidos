const controller = {};

// Listar todos los registros
controller.list = (req, res) => {
    req.getConnection((error, conn) => {
        if (error) return res.status(500).json(error);
        conn.query('select * from detalle_pedido', (err, orderDetails) => {
            if (err) return res.status(500).json(err);
            res.json(orderDetails);
        });
    });
};

// Obtener un registro por su llave compuesta (id_pedido, id_producto)
controller.edit = (req, res) => {
    const { orderId, productId } = req.params;
    req.getConnection((error, conn) => {
        if (error) return res.status(500).json(error);
        conn.query('select * from detalle_pedido where id_pedido = ? and id_producto = ?', [orderId, productId], (err, orderDetail) => {
            if (err) return res.status(500).json(err);
            if (orderDetail.length === 0) return res.status(404).json({ message: "Registro no encontrado" });
            res.json(orderDetail[0]);
        });
    });
};

module.exports = controller;
