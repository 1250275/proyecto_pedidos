const express = require('express');
const router = express.Router();

const receiptController = require('../controllers/receiptController');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const ROLES = require('../constants/roles');

// Todas las rutas requieren sesión iniciada
router.use(authenticate);

// Los comprobantes no se editan ni se eliminan: solo el administrador los anula
const canVoid = authorize(ROLES.ADMIN);

// Rutas de la tabla comprobante
router.get('/', receiptController.list);                        // listar todos (todos los roles)
router.post('/:id/void', canVoid, receiptController.void);      // anular (devuelve stock y dinero)
router.get('/:id', receiptController.edit);                     // obtener por id (todos los roles)

module.exports = router;
