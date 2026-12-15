// Endpoints de consulta dos parâmetros tributários (edital 2.5).
// GET /api/profissoes e GET /api/parametros são públicos: o front-end carrega
// a lista de profissões e os parâmetros direto do back-end.

const parametrosService = require('../services/parametrosService');

const parametrosController = {
  // GET /api/profissoes — lista as profissões e se cada uma usa o Fator R.
  listarProfissoes: async (req, res, next) => {
    try {
      const profissoes = await parametrosService.listarProfissoes();
      return res.json(
        profissoes.map((p) => ({ slug: p.slug, nome: p.nome, usaFatorR: p.usaFatorR })),
      );
    } catch (error) {
      return next(error);
    }
  },

  // GET /api/parametros — faixas, alíquotas e demais parâmetros de PF e PJ.
  listarParametros: async (req, res, next) => {
    try {
      const anoVigencia = Number(req.query.ano) || 2026;
      const lista = await parametrosService.listarParametrosBrutos(anoVigencia);
      return res.json({ anoVigencia, parametros: parametrosService.agruparParametros(lista) });
    } catch (error) {
      return next(error);
    }
  },
};

module.exports = parametrosController;
