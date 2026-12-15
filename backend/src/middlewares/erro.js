// Tratamento centralizado de erros (edital 2.5). Todas as respostas de erro
// seguem o mesmo formato: { "error": "mensagem" }.

// Erro de aplicação com status HTTP conhecido (ex.: 400, 404).
class ErroHttp extends Error {
  constructor(status, mensagem) {
    super(mensagem);
    this.status = status;
    this.publica = true;
  }
}

// Rota não encontrada (404) — registrado após todas as rotas.
function naoEncontrado(req, res) {
  return res.status(404).json({ error: 'Recurso não encontrado.' });
}

// Middleware único de erros não previstos (500) e dos ErroHttp lançados.
// eslint-disable-next-line no-unused-vars
function erroHandler(err, req, res, next) {
  if (err instanceof ErroHttp || (err && err.publica && err.status)) {
    return res.status(err.status).json({ error: err.message });
  }
  console.error('Erro não tratado:', err);
  return res.status(500).json({ error: 'Erro interno do servidor.' });
}

module.exports = { ErroHttp, naoEncontrado, erroHandler };
