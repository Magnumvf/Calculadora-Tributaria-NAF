// Acesso aos parâmetros tributários persistidos e montagem do objeto de
// parâmetros consumido pelo serviço de regras. Centraliza a leitura do banco
// para que a regra de cálculo (regrasTributarias.js) permaneça pura.

const prisma = require('../config/prisma');

async function listarProfissoes() {
  return prisma.profissao.findMany({ where: { ativo: true }, orderBy: { nome: 'asc' } });
}

async function buscarProfissao(slug) {
  if (!slug) return null;
  return prisma.profissao.findUnique({ where: { slug: String(slug).toLowerCase() } });
}

async function listarParametrosBrutos(anoVigencia = 2026) {
  return prisma.parametroTributario.findMany({ where: { anoVigencia }, orderBy: { chave: 'asc' } });
}

// Agrupa os parâmetros por grupo para a resposta de GET /api/parametros.
function agruparParametros(lista) {
  return lista.reduce((acc, p) => {
    (acc[p.grupo] = acc[p.grupo] || []).push({
      chave: p.chave,
      descricao: p.descricao,
      valor: p.valor,
      limite: p.limite,
      deducao: p.deducao,
    });
    return acc;
  }, {});
}

// Converte a lista crua no formato esperado por regrasTributarias.simular.
function montarParametrosCalculo(lista) {
  const por = {};
  for (const p of lista) por[p.chave] = p;
  const val = (chave, padrao) => (por[chave]?.valor ?? padrao);

  const irpf = lista
    .filter((p) => p.grupo === 'IRPF')
    .map((f) => ({ limite: f.limite == null ? Infinity : f.limite, aliquota: f.valor, deducao: f.deducao ?? 0 }))
    .sort((a, b) => a.limite - b.limite);

  const redIsencao = val('redutor_irpf_isencao_ate', 0);
  const redReducao = val('redutor_irpf_reducao_ate', 0);
  const redCoef = val('redutor_irpf_coeficiente', 0);
  const redConst = val('redutor_irpf_constante', 0);
  const cbsAliq = val('cbs_transicao', 0);
  const ibsAliq = val('ibs_transicao', 0);

  return {
    irpf: irpf.length ? irpf : undefined,
    simples: {
      anexoIII: val('simples_anexo_iii', 0.06),
      anexoIV: val('simples_anexo_iv', 0.045),
      anexoV: val('simples_anexo_v', 0.155),
    },
    fatorR: { limite: val('fator_r_limite', 0.28) },
    inss: {
      aliquota: val('inss_aliquota', 0.11),
      baseProLabore: val('inss_base_prolabore', 0.28),
      salarioMinimo: val('inss_salario_minimo', 1621),
    },
    redutorIRPF: {
      ativo: redIsencao > 0 || redReducao > 0 || redCoef > 0 || redConst > 0,
      isencaoAte: redIsencao,
      reducaoAte: redReducao,
      coeficiente: redCoef,
      constante: redConst,
    },
    cbs: { ativo: cbsAliq > 0, aliquota: cbsAliq },
    ibs: { ativo: ibsAliq > 0, aliquota: ibsAliq },
  };
}

// Carrega do banco já no formato do serviço de cálculo.
async function carregarParametrosCalculo(anoVigencia = 2026) {
  const lista = await listarParametrosBrutos(anoVigencia);
  return montarParametrosCalculo(lista);
}

module.exports = {
  listarProfissoes,
  buscarProfissao,
  listarParametrosBrutos,
  agruparParametros,
  montarParametrosCalculo,
  carregarParametrosCalculo,
};
