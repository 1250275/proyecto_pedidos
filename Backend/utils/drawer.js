const { HttpError } = require('./transaction');

const round = (value) => Math.round(Number(value) * 100) / 100;

// Suma (o resta, si el monto es negativo) dinero a una caja
const adjustDrawer = async (db, drawerId, amount) => {
    const value = round(amount);
    if (value === 0) return;
    try {
        const [result] = await db.query(
            'update caja set monto_dinero = monto_dinero + ? where id_caja = ?',
            [value, drawerId]
        );
        if (result.affectedRows === 0) throw new HttpError(400, "Caja no encontrada");
    } catch (err) {
        if (err.code === 'ER_CHECK_CONSTRAINT_VIOLATED') {
            throw new HttpError(400, `La caja ${drawerId} no tiene suficiente dinero para devolver L ${(-value).toFixed(2)}`);
        }
        throw err;
    }
};

module.exports = { round, adjustDrawer };
