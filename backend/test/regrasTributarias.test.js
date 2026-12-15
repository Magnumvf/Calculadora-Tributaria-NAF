const test = require('node:test');
const assert = require('node:assert/strict');
const regras = require('../src/services/regrasTributarias');

test('IRPF: base na faixa de isenção retorna zero', () => {
  const pf = regras.impostoPessoaFisica(2000, 0);
  assert.equal(pf.imposto, 0);
});

test('IRPF: faixa de 27,5% com a parcela dedutível correta', () => {
  const pf = regras.impostoPessoaFisica(10000, 1000); // base 9000
  assert.ok(Math.abs(pf.imposto - 1566.27) < 0.01);
});

test('Redutor do IRPF inativo não altera o imposto', () => {
  const pf = regras.impostoPessoaFisica(10000, 1000, { redutorIRPF: { ativo: false } });
  assert.ok(Math.abs(pf.imposto - 1566.27) < 0.01);
  assert.equal(pf.reducaoIRPF, 0);
});

test('Redutor do IRPF ativo zera o imposto abaixo do teto de isenção', () => {
  const pf = regras.impostoPessoaFisica(4000, 0, {
    redutorIRPF: { ativo: true, isencaoAte: 5000, reducaoAte: 7350, coeficiente: 0, constante: 0 },
  });
  assert.equal(pf.imposto, 0);
  assert.ok(pf.reducaoIRPF > 0);
});

test('PJ: profissão sem Fator R usa a alíquota padrão (Anexo III)', () => {
  const pj = regras.impostoPessoaJuridica(10000, { usaFatorR: false, anexoPadrao: 'Anexo III', aliquotaPadrao: 0.06 });
  assert.equal(pj.anexo, 'Anexo III');
  assert.ok(Math.abs(pj.total - 908) < 0.001); // 600 simples + 308 INSS
});

test('PJ: advogado usa o Anexo IV (4,5%)', () => {
  const pj = regras.impostoPessoaJuridica(10000, { usaFatorR: false, anexoPadrao: 'Anexo IV', aliquotaPadrao: 0.045 });
  assert.equal(pj.anexo, 'Anexo IV');
  assert.ok(Math.abs(pj.simples - 450) < 0.001);
});

test('PJ Fator R: folha alta mantém Anexo III; folha baixa cai para Anexo V', () => {
  const alta = regras.impostoPessoaJuridica(10000, { usaFatorR: true, folha: 2800 });
  assert.equal(alta.anexo, 'Anexo III');
  const baixa = regras.impostoPessoaJuridica(10000, { usaFatorR: true, folha: 2000 });
  assert.equal(baixa.anexo, 'Anexo V');
  assert.ok(Math.abs(baixa.total - 1858) < 0.001); // 1550 + 308
});

test('Transição CBS/IBS inativa não soma nada; ativa soma à PJ', () => {
  const sem = regras.impostoPessoaJuridica(10000, { usaFatorR: false, aliquotaPadrao: 0.06 });
  assert.equal(sem.cbs, 0);
  assert.equal(sem.ibs, 0);
  const com = regras.impostoPessoaJuridica(
    10000,
    { usaFatorR: false, aliquotaPadrao: 0.06 },
    { cbs: { ativo: true, aliquota: 0.009 }, ibs: { ativo: true, aliquota: 0.001 } },
  );
  assert.ok(Math.abs(com.cbs - 90) < 0.001);
  assert.ok(Math.abs(com.ibs - 10) < 0.001);
  assert.ok(Math.abs(com.total - 1008) < 0.001); // 600 + 308 + 90 + 10
});

test('simular retorna melhor opção e memória de cálculo', () => {
  const r = regras.simular({
    tipoProfissao: 'medico',
    faturamento: 10000,
    custos: 750,
    folha: 2800,
    profissao: { usaFatorR: true },
  });
  assert.ok(Number.isFinite(r.impostoPF));
  assert.ok(Number.isFinite(r.impostoPJ));
  assert.ok(['Pessoa Física (PF)', 'Pessoa Jurídica (PJ)'].includes(r.melhorOpcao));
  assert.ok(r.memoriaCalculo && r.memoriaCalculo.pj && r.memoriaCalculo.pf);
});
