const { deleteIfUnused } = require('../utils/references');

const controller = {};

// Listar todos los registros
controller.list = (req, res) => {
    req.getConnection((error, conn) => {
        if (error) return res.status(500).json(error);
        conn.query('select * from producto', (err, products) => {
            if (err) return res.status(500).json(err);
            res.json(products);
        });
    });
};

// Obtener un registro por su id
controller.edit = (req, res) => {
    const { id } = req.params;
    req.getConnection((error, conn) => {
        if (error) return res.status(500).json(error);
        conn.query('select * from producto where id_producto = ?', [id], (err, product) => {
            if (err) return res.status(500).json(err);
            if (product.length === 0) return res.status(404).json({ message: "Registro no encontrado" });
            res.json(product[0]);
        });
    });
};

// Insertar un registro: el stock inicia en 0 y solo cambia con órdenes de compra y ventas
controller.save = (req, res) => {
    const { id_producto, stock, ...data } = req.body;
    data.stock = 0;
    req.getConnection((error, conn) => {
        if (error) return res.status(500).json(error);
        conn.query('insert into producto set ?', [data], (err, result) => {
            if (err) return res.status(500).json(err);
            res.json({ message: "Registro Guardado", id: result.insertId });
        });
    });
};

// Actualizar un registro (el stock no se edita a mano)
controller.update = (req, res) => {
    const { id } = req.params;
    const { id_producto, stock, ...newProduct } = req.body;
    if (Object.keys(newProduct).length === 0) {
        return res.status(400).json({ message: "Debe enviar al menos un campo para actualizar (el stock no se edita a mano)" });
    }
    req.getConnection((error, conn) => {
        if (error) return res.status(500).json(error);
        conn.query('update producto set ? where id_producto = ?', [newProduct, id], (err, result) => {
            if (err) return res.status(500).json(err);
            if (result.affectedRows === 0) return res.status(404).json({ message: "Registro no encontrado" });
            res.json({ message: "Registro Actualizado" });
        });
    });
};

// Eliminar un registro (solo si ninguna otra tabla lo usa)
controller.delete = (req, res) => deleteIfUnused(req, res, { table: 'producto', key: 'id_producto', label: 'este producto' });

module.exports = controller;
