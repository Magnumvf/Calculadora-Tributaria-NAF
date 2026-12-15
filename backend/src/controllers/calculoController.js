// Controlador de simulações (edital 2.5). A regra de cálculo fica em
// services/regrasTributarias.js; aqui tratamos validação, persistência e as
// respostas HTTP. A persistência usa o modelo Simulacao.

const prisma = require('../config/prisma');
const regras = require('../services/regrasTributarias');
const parametrosService = require('../services/parametrosService');

const RENDA_MAXIMA = 15000;

// Validação dos dados de entrada (status 400 com mensagem descritiva).
async function validarEntrada({ tipoProfissao, faturamento, custos, folha }) {
  if (!tipoProfissao) {
    return { erro: 'Informe a profissão.' };
  }
  const renda = Number(faturamento);
  if (!Number.isFinite(renda) || renda <= 0 || renda > RENDA_MAXIMA) {
    return { erro: 'A renda mensal deve ser maior que zero e no máximo R$ 15.000,00.' };
  }
  const custosNum = custos === undefined || custos === null || custos === '' ? 0 : Number(custos);
  if (!Number.isFinite(custosNum) || custosNum < 0) {
    return { erro: 'Os custos mensais não podem ser negativos.' };
  }

  const profissao = await parametrosService.buscarProfissao(tipoProfissao);
  if (!profissao) {
    return { erro: 'Profissão inexistente.' };
  }

  let folhaNum = null;
  if (profissao.usaFatorR) {
    if (folha === undefined || folha === null || folha === '') {
      return { erro: 'Para profissões com Fator R, informe a folha de pagamento / pró-labore.' };
    }
    folhaNum = Number(folha);
    if (!Number.isFinite(folhaNum) || folhaNum < 0) {
      return { erro: 'A folha de pagamento deve ser um valor igual ou maior que zero.' };
    }
  }

  return { dados: { renda, custosNum, folhaNum, profissao } };
}

const calculoController = {
  // POST /api/simulacoes
  create: async (req, res, next) => {
    try {
      const { tipoProfissao, faturamento, custos, folha } = req.body;
      const { erro, dados } = await validarEntrada({ tipoProfissao, faturamento, custos, folha });
      if (erro) return res.status(400).json({ error: erro });

      const parametros = await parametrosService.carregarParametrosCalculo(2026);
      const resultado = regras.simular(
        { tipoProfissao, faturamento: dados.renda, custos: dados.custosNum, folha: dados.folhaNum, profissao: dados.profissao },
        parametros,
      );

      const simulacao = await prisma.simulacao.create({
        data: {
          userId: req.userId,
          profissaoId: dados.profissao.id,
          tipoProfissao,
          faturamento: dados.renda,
          custos: dados.custosNum,
          folha: dados.folhaNum,
          impostoPF: resultado.impostoPF,
          impostoPJ: resultado.impostoPJ,
          melhorOpcao: resultado.melhorOpcao,
          economiaMensal: resultado.economiaMensal,
          fatorR: resultado.fatorR,
          anexo: resultado.anexo,
          aliquotaPJ: resultado.aliquotaPJ,
          memoriaCalculo: resultado.memoriaCalculo,
        },
      });

      return res.status(201).json({ message: 'Simulação calculada e salva com sucesso!', calculo: simulacao });
    } catch (error) {
      return next(error);
    }
  },

  // GET /api/simulacoes/:id
  detail: async (req, res, next) => {
    try {
      const simulacao = await prisma.simulacao.findFirst({
        where: { id: req.params.id, userId: req.userId },
      });
      if (!simulacao) return res.status(404).json({ error: 'Simulação não encontrada.' });
      return res.json(simulacao);
    } catch (error) {
      return next(error);
    }
  },

  // DELETE /api/simulacoes/:id
  remove: async (req, res, next) => {
    try {
      const { count } = await prisma.simulacao.deleteMany({
        where: { id: req.params.id, userId: req.userId },
      });
      if (!count) return res.status(404).json({ error: 'Simulação não encontrada.' });
      return res.status(204).end();
    } catch (error) {
      return next(error);
    }
  },

  // GET /api/simulacoes
  history: async (req, res, next) => {
    try {
      const historico = await prisma.simulacao.findMany({
        where: { userId: req.userId },
        orderBy: { createdAt: 'desc' },
      });
      return res.status(200).json(historico);
    } catch (error) {
      return next(error);
    }
  },
};

module.exports = { ...calculoController, validarEntrada };
