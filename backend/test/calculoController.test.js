const test = require("node:test");
const assert = require("node:assert/strict");

// Profissões usadas pelo controlador (antes fixas no código, agora vindas do banco).
const PROFISSOES = {
  psicologo: { id: 1, slug: "psicologo", nome: "Psicólogo(a)", usaFatorR: false, anexoPadrao: "Anexo III", aliquotaPadrao: 0.06 },
  arquiteto: { id: 2, slug: "arquiteto", nome: "Arquiteto(a)", usaFatorR: false, anexoPadrao: "Anexo III", aliquotaPadrao: 0.06 },
  advogado: { id: 3, slug: "advogado", nome: "Advogado(a)", usaFatorR: false, anexoPadrao: "Anexo IV", aliquotaPadrao: 0.045 },
  medico: { id: 4, slug: "medico", nome: "Médico(a)", usaFatorR: true, anexoPadrao: null, aliquotaPadrao: null },
  dentista: { id: 5, slug: "dentista", nome: "Dentista", usaFatorR: true, anexoPadrao: null, aliquotaPadrao: null },
};

const prismaPath = require.resolve("../src/config/prisma");
const registrosCriados = [];
require.cache[prismaPath] = {
  id: prismaPath,
  filename: prismaPath,
  loaded: true,
  exports: {
    simulacao: {
      create: async ({ data }) => {
        const registro = { id: `simulacao-${registrosCriados.length + 1}`, createdAt: new Date("2026-11-01T12:00:00Z"), ...data };
        registrosCriados.push(registro);
        return registro;
      },
      findMany: async () => [...registrosCriados],
      findFirst: async ({ where }) => registrosCriados.find((item) => corresponde(item, where)),
      deleteMany: async ({ where }) => {
        const indice = registrosCriados.findIndex((item) => corresponde(item, where));
        if (indice < 0) return { count: 0 };
        registrosCriados.splice(indice, 1);
        return { count: 1 };
      },
    },
    profissao: {
      findUnique: async ({ where }) => PROFISSOES[where.slug] || null,
    },
    // Sem parâmetros no banco: o serviço usa os padrões de 2026 (sem redutor/CBS/IBS),
    // mantendo os mesmos valores verificados pela M2.
    parametroTributario: {
      findMany: async () => [],
    },
  },
};

const controller = require("../src/controllers/calculoController");

function corresponde(item, where) {
  return Object.entries(where).every(([campo, valor]) => item[campo] === valor);
}

async function chamar(handler, body = {}, params = {}, userId = "usuario-teste") {
  const response = {
    statusCode: 200,
    end() { return this; },
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(value) { this.body = value; return this; },
  };
  const next = (err) => { throw err; };
  await handler({ body, params, userId }, response, next);
  return response;
}

const calcular = (body) => chamar(controller.create, body);

test("médico com Fator R exatamente em 28% persiste anexo e alíquota da M2", async () => {
  const response = await calcular({ tipoProfissao: "medico", faturamento: 10000, custos: 0, folha: 2800 });

  assert.equal(response.statusCode, 201);
  assert.equal(response.body.calculo.fatorR, 0.28);
  assert.equal(response.body.calculo.anexo, "Anexo III");
  assert.equal(response.body.calculo.aliquotaPJ, 0.06);
  assert.equal(response.body.calculo.folha, 2800);
});

test("dentista abaixo de 28% fica no Anexo V", async () => {
  const response = await calcular({ tipoProfissao: "dentista", faturamento: 10000, custos: 0, folha: 2799 });

  assert.equal(response.body.calculo.fatorR, 0.2799);
  assert.equal(response.body.calculo.anexo, "Anexo V");
  assert.equal(response.body.calculo.aliquotaPJ, 0.155);
});

test("M2 exige folha válida para médicos e dentistas", async () => {
  assert.equal((await calcular({ tipoProfissao: "medico", faturamento: 10000 })).statusCode, 400);
  assert.equal((await calcular({ tipoProfissao: "dentista", faturamento: 10000, folha: -1 })).statusCode, 400);
});

test("advogado, psicólogo e arquiteto preservam seus enquadramentos", async () => {
  const advogado = await calcular({ tipoProfissao: "advogado", faturamento: 10000, custos: 0 });
  const psicologo = await calcular({ tipoProfissao: "psicologo", faturamento: 10000, custos: 0 });
  const arquiteto = await calcular({ tipoProfissao: "arquiteto", faturamento: 10000, custos: 0 });

  assert.equal(advogado.body.calculo.anexo, "Anexo IV");
  assert.equal(advogado.body.calculo.aliquotaPJ, 0.045);
  assert.equal(psicologo.body.calculo.anexo, "Anexo III");
  assert.equal(psicologo.body.calculo.aliquotaPJ, 0.06);
  assert.equal(arquiteto.body.calculo.anexo, "Anexo III");
  assert.equal(arquiteto.body.calculo.fatorR, null);
});

test("profissão inexistente é recusada com 400", async () => {
  const response = await calcular({ tipoProfissao: "veterinario", faturamento: 10000, custos: 0 });
  assert.equal(response.statusCode, 400);
});

test("renda fora do limite (0 ou acima de 15.000) é recusada com 400", async () => {
  assert.equal((await calcular({ tipoProfissao: "psicologo", faturamento: 0 })).statusCode, 400);
  assert.equal((await calcular({ tipoProfissao: "psicologo", faturamento: 15000.01 })).statusCode, 400);
});

test("histórico retorna os campos M2 persistidos", async () => {
  await calcular({ tipoProfissao: "medico", faturamento: 10000, custos: 500, folha: 2800 });
  const response = await chamar(controller.history);
  const medico = response.body.find((calculo) => calculo.tipoProfissao === "medico");

  assert.equal(response.statusCode, 200);
  assert.equal(medico.folha, 2800);
  assert.equal(medico.fatorR, 0.28);
  assert.equal(medico.anexo, "Anexo III");
  assert.equal(medico.aliquotaPJ, 0.06);
});

test("consulta e exclusão ficam restritas ao titular da simulação", async () => {
  const resposta = await calcular({ tipoProfissao: "arquiteto", faturamento: 8000, custos: 500 });
  const { id } = resposta.body.calculo;
  const params = { id };

  for (const handler of [controller.detail, controller.remove]) {
    const acesso = await chamar(handler, {}, params, "outro-usuario");
    assert.equal(acesso.statusCode, 404);
  }

  const consulta = await chamar(controller.detail, {}, params);
  assert.equal(consulta.body.id, id);
  assert.equal((await chamar(controller.remove, {}, params)).statusCode, 204);
  assert.equal((await chamar(controller.detail, {}, params)).statusCode, 404);
  assert.equal((await chamar(controller.remove, {}, params)).statusCode, 404);
});
