// Carga inicial (seed) exigida pelo edital 2.5: popula as profissões e os
// parâmetros tributários de 2026, para a aplicação funcionar logo após a
// instalação. Idempotente (usa upsert) — pode rodar quantas vezes precisar.
//
// Execute com: npx prisma db seed   (ou: npm run seed)

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const profissoes = [
  { slug: 'psicologo', nome: 'Psicólogo(a)', usaFatorR: false, anexoPadrao: 'Anexo III', aliquotaPadrao: 0.06 },
  { slug: 'arquiteto', nome: 'Arquiteto(a)', usaFatorR: false, anexoPadrao: 'Anexo III', aliquotaPadrao: 0.06 },
  { slug: 'advogado', nome: 'Advogado(a)', usaFatorR: false, anexoPadrao: 'Anexo IV', aliquotaPadrao: 0.045 },
  { slug: 'medico', nome: 'Médico(a)', usaFatorR: true, anexoPadrao: null, aliquotaPadrao: null },
  { slug: 'dentista', nome: 'Dentista', usaFatorR: true, anexoPadrao: null, aliquotaPadrao: null },
];

// grupo, chave, descricao, valor, limite, deducao
const parametros = [
  // IRPF 2026 — faixa: valor=alíquota, limite=teto da base, deducao=parcela a deduzir.
  { grupo: 'IRPF', chave: 'irpf_faixa_1', descricao: 'IRPF faixa 1 (isento)', valor: 0, limite: 2428.8, deducao: 0 },
  { grupo: 'IRPF', chave: 'irpf_faixa_2', descricao: 'IRPF faixa 2 (7,5%)', valor: 0.075, limite: 2826.65, deducao: 182.16 },
  { grupo: 'IRPF', chave: 'irpf_faixa_3', descricao: 'IRPF faixa 3 (15%)', valor: 0.15, limite: 3751.05, deducao: 394.16 },
  { grupo: 'IRPF', chave: 'irpf_faixa_4', descricao: 'IRPF faixa 4 (22,5%)', valor: 0.225, limite: 4664.68, deducao: 675.49 },
  { grupo: 'IRPF', chave: 'irpf_faixa_5', descricao: 'IRPF faixa 5 (27,5%)', valor: 0.275, limite: null, deducao: 908.73 },

  // Simples Nacional
  { grupo: 'SIMPLES', chave: 'simples_anexo_iii', descricao: 'Simples — Anexo III', valor: 0.06, limite: null, deducao: null },
  { grupo: 'SIMPLES', chave: 'simples_anexo_iv', descricao: 'Simples — Anexo IV', valor: 0.045, limite: null, deducao: null },
  { grupo: 'SIMPLES', chave: 'simples_anexo_v', descricao: 'Simples — Anexo V', valor: 0.155, limite: null, deducao: null },

  // Fator R
  { grupo: 'FATOR_R', chave: 'fator_r_limite', descricao: 'Fator R — limite para Anexo III (28%)', valor: 0.28, limite: null, deducao: null },

  // INSS / pró-labore
  { grupo: 'INSS', chave: 'inss_aliquota', descricao: 'INSS sobre o pró-labore', valor: 0.11, limite: null, deducao: null },
  { grupo: 'INSS', chave: 'inss_base_prolabore', descricao: 'Base do pró-labore (28% da receita)', valor: 0.28, limite: null, deducao: null },
  { grupo: 'INSS', chave: 'inss_salario_minimo', descricao: 'Salário mínimo (piso do pró-labore)', valor: 1621, limite: null, deducao: null },

  // ---------------------------------------------------------------------------
  // REGRAS DE 2025 — valores oficiais (Receita Federal, tabelas de 2026).
  // Confirmar com o ANEXO I se o professor adotar base/aplicação diferente.
  // Redutor do IRPF — Lei 15.270/2025 (redução mensal):
  //   base até R$ 5.000,00  -> imposto zerado;
  //   base de 5.000,01 a 7.350,00 -> redução = 978,62 - 0,133145 x base.
  { grupo: 'REDUTOR_IRPF', chave: 'redutor_irpf_isencao_ate', descricao: 'Redutor IRPF — base com imposto zerado (Lei 15.270/2025)', valor: 5000, limite: null, deducao: null },
  { grupo: 'REDUTOR_IRPF', chave: 'redutor_irpf_reducao_ate', descricao: 'Redutor IRPF — base com redução parcial (Lei 15.270/2025)', valor: 7350, limite: null, deducao: null },
  { grupo: 'REDUTOR_IRPF', chave: 'redutor_irpf_coeficiente', descricao: 'Redutor IRPF — coeficiente da redução (0,133145)', valor: 0.133145, limite: null, deducao: null },
  { grupo: 'REDUTOR_IRPF', chave: 'redutor_irpf_constante', descricao: 'Redutor IRPF — constante da redução (978,62)', valor: 978.62, limite: null, deducao: null },
  // Transição CBS/IBS — LC 214/2025, alíquotas de teste de 2026 aplicadas sobre o faturamento.
  { grupo: 'CBS', chave: 'cbs_transicao', descricao: 'CBS — alíquota de transição 2026 (0,9%)', valor: 0.009, limite: null, deducao: null },
  { grupo: 'IBS', chave: 'ibs_transicao', descricao: 'IBS — alíquota de transição 2026 (0,1%)', valor: 0.001, limite: null, deducao: null },
];

async function main() {
  for (const p of profissoes) {
    await prisma.profissao.upsert({ where: { slug: p.slug }, update: p, create: p });
  }
  for (const p of parametros) {
    const dados = { ...p, anoVigencia: 2026 };
    await prisma.parametroTributario.upsert({ where: { chave: p.chave }, update: dados, create: dados });
  }
  console.log(`Seed concluído: ${profissoes.length} profissões e ${parametros.length} parâmetros de 2026.`);
}

main()
  .catch((e) => {
    console.error('Erro ao executar o seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
