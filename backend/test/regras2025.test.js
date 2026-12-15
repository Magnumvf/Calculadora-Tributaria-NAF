const test = require('node:test');
const assert = require('node:assert/strict');
const regras = require('../src/services/regrasTributarias');
const { montarParametrosCalculo } = require('../src/services/parametrosService');

const REDUTOR_2026 = { ativo: true, isencaoAte: 5000, reducaoAte: 7350, coeficiente: 0.133145, constante: 978.62 };

test('Redutor 2025: base até R$ 5.000 zera o IRPF', () => {
  const pf = regras.impostoPessoaFisica(4500, 0, { redutorIRPF: REDUTOR_2026 });
  assert.equal(pf.imposto, 0);
});

test('Redutor 2025: faixa R$ 5.000–7.350 aplica a fórmula oficial', () => {
  // base 6000: imposto cheio 741,27 ; redução = 978,62 - 0,133145*6000 = 179,75
  const pf = regras.impostoPessoaFisica(6000, 0, { redutorIRPF: REDUTOR_2026 });
  assert.ok(Math.abs(pf.imposto - 561.52) < 0.02, `esperado ~561,52, obtido ${pf.imposto}`);
});

test('Redutor 2025: acima de R$ 7.350 não há redução', () => {
  const pf = regras.impostoPessoaFisica(8000, 0, { redutorIRPF: REDUTOR_2026 });
  const semRedutor = regras.impostoPessoaFisica(8000, 0, { redutorIRPF: { ativo: false } });
  assert.ok(Math.abs(pf.imposto - semRedutor.imposto) < 0.001);
  assert.equal(pf.reducaoIRPF, 0);
});

test('montarParametrosCalculo ativa redutor e CBS/IBS quando o seed tem valores', () => {
  const lista = [
    { grupo: 'IRPF', chave: 'irpf_faixa_1', valor: 0, limite: 2428.8, deducao: 0 },
    { grupo: 'IRPF', chave: 'irpf_faixa_5', valor: 0.275, limite: null, deducao: 908.73 },
    { grupo: 'REDUTOR_IRPF', chave: 'redutor_irpf_isencao_ate', valor: 5000 },
    { grupo: 'REDUTOR_IRPF', chave: 'redutor_irpf_reducao_ate', valor: 7350 },
    { grupo: 'REDUTOR_IRPF', chave: 'redutor_irpf_coeficiente', valor: 0.133145 },
    { grupo: 'REDUTOR_IRPF', chave: 'redutor_irpf_constante', valor: 978.62 },
    { grupo: 'CBS', chave: 'cbs_transicao', valor: 0.009 },
    { grupo: 'IBS', chave: 'ibs_transicao', valor: 0.001 },
  ];
  const p = montarParametrosCalculo(lista);
  assert.equal(p.redutorIRPF.ativo, true);
  assert.equal(p.redutorIRPF.constante, 978.62);
  assert.equal(p.cbs.ativo, true);
  assert.equal(p.cbs.aliquota, 0.009);
  assert.equal(p.ibs.ativo, true);
  assert.equal(p.irpf[p.irpf.length - 1].limite, Infinity);
});
