const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/authRoutes');
const calculoRoutes = require('./routes/calculoRoutes');
const emailRoutes = require('./routes/emailRoutes');
const parametrosRoutes = require('./routes/parametrosRoutes');
const { naoEncontrado, erroHandler } = require('./middlewares/erro');

const app = express();
const PORT = process.env.BACKEND_PORT || 3000;

app.use(cors());
app.use(express.json());

// Verificação de saúde da API (usada durante a apresentação).
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'calculadora-naf-backend',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

app.use('/auth', authRoutes);
app.use(parametrosRoutes);
app.use(calculoRoutes);
app.use('/emails', emailRoutes);

app.get('/', (req, res) => {
  res.json({
    status: 'Sucesso',
    message: 'Backend da Calculadora NAF rodando com Express no Docker!',
  });
});

// 404 para rotas inexistentes e middleware único de erro (sempre por último).
app.use(naoEncontrado);
app.use(erroHandler);

app.listen(PORT, () => {
  console.log(`Servidor Express rodando na porta ${PORT}`);
});

module.exports = app;
