import test from "node:test";
import assert from "node:assert/strict";
import { criarRelatorio } from "./relatorioPdf.js";
import { resultadoComparativo } from "./resultadoComparativo.js";

for (const fatorR of [null, 0.28]) {
  test(`gera duas páginas A4 com resumo e memória separados (Fator R: ${fatorR})`, () => {
    const calculo = {
      faturamento: 10000, custos: 1000, impostoPF: 1566.27, impostoPJ: 908,
      folha: 2800, fatorR, aliquotaPJ: 0.06, anexo: "Anexo III",
      melhorOpcao: "Pessoa Jurídica (PJ)", economiaMensal: 658.27,
    };
    const pdf = criarRelatorio(calculo, resultadoComparativo(calculo), "Médico(a)", "15/12/2026, 14:30");
    assert.equal(pdf.getNumberOfPages(), 2);
    assert.equal(Math.round(pdf.internal.pageSize.getHeight()), 297);
    const conteudo = pdf.output();
    const resumo = conteudo.indexOf("Tributos mensais");
    const memoria = conteudo.indexOf("Memória de cálculo");
    assert.ok(resumo > 0 && memoria > resumo);
    assert.equal(conteudo.match(/Aviso de estimativa/g)?.length, 2);
    assert.ok(conteudo.includes("R$ 1.566,27"));
    assert.ok(conteudo.includes("INSS sobre pró-labore"));
    assert.ok(conteudo.includes("(Não informado)"));
    assert.ok(!conteudo.includes("(11%)"));
  });
}

test("imprime a alíquota de INSS registrada na memória de cálculo", () => {
  const calculo = { detalhe: { salarioBase: 2000, inss: 175, aliquotaInss: 0.0875 } };
  const resultado = resultadoComparativo(calculo);
  assert.equal(resultado.pj.aliquotaInss, "8,75%");
  const pdf = criarRelatorio(calculo, resultado, "Médico(a)", "15/12/2026, 14:30");
  assert.ok(pdf.output().includes("(8,75%)"));
});
