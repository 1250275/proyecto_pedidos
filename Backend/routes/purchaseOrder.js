const express = require('express');
const router = express.Router();

const purchaseOrderController = require('../controllers/purchaseOrderController');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const ROLES = require('../constants/roles');

// El comprador registra las órdenes, el bodeguero recibe la mercadería y el administrador hace todo
router.use(authenticate, authorize(ROLES.ADMIN, ROLES.BUYER, ROLES.WAREHOUSE));
const canBuy = authorize(ROLES.ADMIN, ROLES.BUYER);
const canReceive = authorize(ROLES.ADMIN, ROLES.WAREHOUSE);

// Rutas de la tabla orden_compra (no se eliminan: se anulan)
router.get('/', purchaseOrderController.list);                                  // listar todas
router.post('/', canBuy, purchaseOrderController.save);                         // registrar (pendiente)
router.post('/:id/receive', canReceive, purchaseOrderController.receive);       // recibir mercadería (suma stock)
router.post('/:id/void', canBuy, purchaseOrderController.void);                 // anular
router.get('/:id', purchaseOrderController.edit);                               // obtener con su detalle
router.post('/:id', canBuy, purchaseOrderController.update);                    // modificar (solo pendiente)

module.exports = router;
