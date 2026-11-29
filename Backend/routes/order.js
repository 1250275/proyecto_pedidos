const express = require('express');
const router = express.Router();

const orderController = require('../controllers/orderController');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const ROLES = require('../constants/roles');

// Todas las rutas requieren sesión iniciada
router.use(authenticate);

// Los pedidos solo se crean con una venta y no se editan ni se eliminan (se anula su comprobante)
const canSell = authorize(ROLES.ADMIN, ROLES.CASHIER);

// Rutas de la tabla pedido
router.get('/', orderController.list);                        // listar todos (todos los roles)
router.post('/checkout', canSell, orderController.checkout);  // registrar una venta desde el carrito
router.get('/:id', orderController.edit);                     // obtener por id (todos los roles)

module.exports = router;
