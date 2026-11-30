const { deleteIfUnused } = require('../utils/references');

const controller = {};

const isPositivePrice = (value) => value !== '' && value !== null && Number.isFinite(Number(value)) && Number(value) > 0;
const isEmpty = (value) => value === undefined || value === null || value === '';
const PRICE_MESSAGE = "El precio de venta debe ser un número mayor que 0";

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

// Insertar un registro: el stock inicia en 0, y los precios de compra y venta se fijan con la primera orden de compra
controller.save = (req, res) => {
    const { id_producto, stock, precio_compra, ...data } = req.body;
    if (isEmpty(data.precio_venta)) data.precio_venta = null;
    else if (!isPositivePrice(data.precio_venta)) return res.status(400).json({ message: PRICE_MESSAGE });
    data.stock = 0;
    req.getConnection((error, conn) => {
        if (error) return res.status(500).json(error);
        conn.query('insert into producto set ?', [data], (err, result) => {
            if (err) return res.status(500).json(err);
            res.json({ message: "Registro Guardado", id: result.insertId });
        });
    });
};

// Actualizar un registro (el stock y el precio de compra no se editan a mano)
controller.update = (req, res) => {
    const { id } = req.params;
    const { id_producto, stock, precio_compra, ...newProduct } = req.body;
    if (Object.keys(newProduct).length === 0) {
        return res.status(400).json({ message: "Debe enviar al menos un campo para actualizar (el stock y el precio de compra no se editan a mano)" });
    }
    if (newProduct.precio_venta !== undefined && !isPositivePrice(newProduct.precio_venta)) {
        return res.status(400).json({ message: PRICE_MESSAGE });
    }
    req.getConnection(async (error, conn) => {
        if (error) return res.status(500).json(error);
        if (newProduct.precio_venta !== undefined) {
            try {
                const [rows] = await conn.promise().query('select precio_compra from producto where id_producto = ?', [id]);
                const costo = rows[0]?.precio_compra;
                if (costo != null && Number(newProduct.precio_venta) < Number(costo)) {
                    return res.status(400).json({ message: `El precio de venta no puede ser menor que el precio de compra (L ${costo})` });
                }
            } catch (err) {
                return res.status(500).json(err);
            }
        }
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
