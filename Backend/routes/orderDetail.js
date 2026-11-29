const express = require('express');
const router = express.Router();

const orderDetailController = require('../controllers/orderDetailController');
const authenticate = require('../middlewares/authenticate');

// Todas las rutas requieren sesión iniciada
router.use(authenticate);

// El detalle se registra con la venta y no se modifica después (solo consulta)
router.get('/', orderDetailController.list);                        // listar todos (todos los roles)
router.get('/:orderId/:productId', orderDetailController.edit);     // obtener por llave compuesta

module.exports = router;
