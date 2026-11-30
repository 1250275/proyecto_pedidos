const express = require('express');
const router = express.Router();

const purchaseOrderController = require('../controllers/purchaseOrderController');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const ROLES = require('../constants/roles');

// El comprador registra y modifica las órdenes, el administrador las aprueba fijando precios de venta y el bodeguero recibe la mercadería
router.use(authenticate, authorize(ROLES.ADMIN, ROLES.BUYER, ROLES.WAREHOUSE));
const canBuy = authorize(ROLES.ADMIN, ROLES.BUYER);

// Rutas de la tabla orden_compra (no se eliminan: se anulan)
router.get('/', purchaseOrderController.list);                                  // listar todas
router.post('/', authorize(ROLES.BUYER), purchaseOrderController.save);         // registrar (pendiente, solo el comprador)
router.post('/:id/approve', authorize(ROLES.ADMIN), purchaseOrderController.approve); // aprobar y fijar precios de venta
router.post('/:id/receive', authorize(ROLES.WAREHOUSE), purchaseOrderController.receive); // recibir mercadería (solo el bodeguero)
router.post('/:id/void', canBuy, purchaseOrderController.void);                 // anular
router.get('/:id', purchaseOrderController.edit);                               // obtener con su detalle
router.post('/:id', authorize(ROLES.BUYER), purchaseOrderController.update);   // modificar (solo pendiente, solo el comprador)

module.exports = router;
