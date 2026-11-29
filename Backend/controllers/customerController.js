const { deleteIfUnused } = require('../utils/references');

const controller = {};

// Listar todos los registros
controller.list = (req, res) => {
    req.getConnection((error, conn) => {
        if (error) return res.status(500).json(error);
        conn.query('select * from cliente', (err, customers) => {
            if (err) return res.status(500).json(err);
            res.json(customers);
        });
    });
};

// Obtener un registro por su id
controller.edit = (req, res) => {
    const { id } = req.params;
    req.getConnection((error, conn) => {
        if (error) return res.status(500).json(error);
        conn.query('select * from cliente where dni_cliente = ?', [id], (err, customer) => {
            if (err) return res.status(500).json(err);
            if (customer.length === 0) return res.status(404).json({ message: "Registro no encontrado" });
            res.json(customer[0]);
        });
    });
};

// Insertar un registro
controller.save = (req, res) => {
    const data = req.body;
    req.getConnection((error, conn) => {
        if (error) return res.status(500).json(error);
        conn.query('insert into cliente set ?', [data], (err, result) => {
            if (err) return res.status(500).json(err);
            res.json({ message: "Registro Guardado", id: data.dni_cliente });
        });
    });
};

// Actualizar un registro
controller.update = (req, res) => {
    const { id } = req.params;
    const newCustomer = req.body;
    req.getConnection((error, conn) => {
        if (error) return res.status(500).json(error);
        conn.query('update cliente set ? where dni_cliente = ?', [newCustomer, id], (err, result) => {
            if (err) return res.status(500).json(err);
            if (result.affectedRows === 0) return res.status(404).json({ message: "Registro no encontrado" });
            res.json({ message: "Registro Actualizado" });
        });
    });
};

// Eliminar un registro (solo si ninguna otra tabla lo usa)
controller.delete = (req, res) => deleteIfUnused(req, res, { table: 'cliente', key: 'dni_cliente', label: 'este cliente' });

module.exports = controller;
