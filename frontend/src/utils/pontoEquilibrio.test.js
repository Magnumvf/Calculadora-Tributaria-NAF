import test from "node:test";
import assert from "node:assert/strict";
import {
  impostoPessoaFisica,
  impostoPessoaJuridica,
  pontoEquilibrio,
} from "./pontoEquilibrio.js";

test("IRPF: renda dentro da faixa de isenção retorna zero", () => {
  assert.equal(impostoPessoaFisica(2000, 0), 0);
});

test("IRPF: usa a faixa de 27,5% com a parcela dedutível correta", () => {
  // base 9000 -> 9000 * 0,275 - 908,73
  assert.ok(Math.abs(impostoPessoaFisica(10000, 1000) - 1566.27) < 0.01);
});

test("PJ Fator R: folha alta mantém o Anexo III (6%)", () => {
  const r = impostoPessoaJuridica(10000, { profissao: "medico", folha: 2800 });
  assert.equal(r.anexo, "Anexo III");
  assert.equal(r.aliquota, 0.06);
  assert.ok(Math.abs(r.fatorR - 0.28) < 1e-9);
});

test("PJ Fator R: folha baixa cai para o Anexo V (15,5%)", () => {
  const r = impostoPessoaJuridica(10000, { profissao: "medico", folha: 2000 });
  assert.equal(r.anexo, "Anexo V");
  assert.equal(r.aliquota, 0.155);
});

test("PJ: advogado permanece no Anexo IV (4,5%)", () => {
  const r = impostoPessoaJuridica(8000, { profissao: "advogado" });
  assert.equal(r.anexo, "Anexo IV");
  assert.equal(r.aliquota, 0.045);
});

test("Ponto de equilíbrio: psicólogo tem cruzamento dentro da faixa", () => {
  const { status, equilibrioRenda, pontos } = pontoEquilibrio({
    tipoProfissao: "psicologo",
    custos: 0,
  });
  assert.equal(status, "cruza");
  assert.ok(Number.isFinite(equilibrioRenda));
  assert.ok(equilibrioRenda > 4000 && equilibrioRenda < 6000);
  // abaixo do equilíbrio a PF é mais barata; acima, a PJ.
  const antes = pontos.find((p) => p.renda <= equilibrioRenda - 500);
  const depois = pontos.find((p) => p.renda >= equilibrioRenda + 500);
  assert.ok(antes.pf < antes.pj);
  assert.ok(depois.pj < depois.pf);
});
