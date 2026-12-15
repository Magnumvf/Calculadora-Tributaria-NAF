const express = require('express');
const router = express.Router();
const parametrosController = require('../controllers/parametrosController');

// Rotas públicas de consulta (sem autenticação): o front-end usa a lista de
// profissões para montar o formulário antes mesmo do login.
router.get('/api/profissoes', parametrosController.listarProfissoes);
router.get('/api/parametros', parametrosController.listarParametros);

module.exports = router;
