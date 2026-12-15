const express = require('express');
const router = express.Router();
const calculoController = require('../controllers/calculoController');
const authMiddleware = require('../middlewares/authMiddleware');

// Os caminhos /calculos preservam o contrato dos clientes anteriores à NP3.
router.post(['/api/simulacoes', '/calculos'], authMiddleware, calculoController.create);
router.get(['/api/simulacoes', '/calculos/historico'], authMiddleware, calculoController.history);
router.get('/api/simulacoes/:id', authMiddleware, calculoController.detail);
router.delete('/api/simulacoes/:id', authMiddleware, calculoController.remove);

module.exports = router;
