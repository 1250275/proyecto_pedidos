const controller = {};

const selectDrawers =
    "select c.id_caja, c.monto_dinero, c.id_empleado, concat(e.nombre, ' ', e.apellidos) as nombre_empleado " +
    "from caja c left join empleado e on e.id_empleado = c.id_empleado";

// Solo se guardan los campos de la tabla (el nombre del empleado es de la consulta)
const drawerFields = ({ monto_dinero, id_empleado }) => {
    const data = {};
    if (monto_dinero !== undefined) data.monto_dinero = monto_dinero;
    if (id_empleado !== undefined) data.id_empleado = id_empleado || null;
    return data;
};

// Listar todos los registros
controller.list = (req, res) => {
    req.getConnection((error, conn) => {
        if (error) return res.status(500).json(error);
        conn.query(selectDrawers + ' order by c.id_caja', (err, drawers) => {
            if (err) return res.status(500).json(err);
            res.json(drawers);
        });
    });
};

// Obtener un registro por su id
controller.edit = (req, res) => {
    const { id } = req.params;
    req.getConnection((error, conn) => {
        if (error) return res.status(500).json(error);
        conn.query(selectDrawers + ' where c.id_caja = ?', [id], (err, drawer) => {
            if (err) return res.status(500).json(err);
            if (drawer.length === 0) return res.status(404).json({ message: "Registro no encontrado" });
            res.json(drawer[0]);
        });
    });
};

// Insertar un registro
controller.save = (req, res) => {
    const data = drawerFields(req.body);
    req.getConnection((error, conn) => {
        if (error) return res.status(500).json(error);
        conn.query('insert into caja set ?', [data], (err, result) => {
            if (err) return res.status(500).json(err);
            res.json({ message: "Registro Guardado", id: result.insertId });
        });
    });
};

// Actualizar un registro
controller.update = (req, res) => {
    const { id } = req.params;
    const newDrawer = drawerFields(req.body);
    if (Object.keys(newDrawer).length === 0) {
        return res.status(400).json({ message: "Debe enviar al menos uno de: monto_dinero, id_empleado" });
    }
    req.getConnection((error, conn) => {
        if (error) return res.status(500).json(error);
        conn.query('update caja set ? where id_caja = ?', [newDrawer, id], (err, result) => {
            if (err) return res.status(500).json(err);
            if (result.affectedRows === 0) return res.status(404).json({ message: "Registro no encontrado" });
            res.json({ message: "Registro Actualizado" });
        });
    });
};

// Eliminar un registro
controller.delete = (req, res) => {
    const { id } = req.params;
    req.getConnection((error, conn) => {
        if (error) return res.status(500).json(error);
        conn.query('delete from caja where id_caja = ?', [id], (err, result) => {
            if (err) return res.status(500).json(err);
            if (result.affectedRows === 0) return res.status(404).json({ message: "Registro no encontrado" });
            res.json({ message: "Registro Eliminado" });
        });
    });
};

module.exports = controller;
