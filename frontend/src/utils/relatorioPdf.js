import { jsPDF } from "jspdf";

const azul = "#132436";
const cinza = "#46566A";
const fundo = "#EFF3F8";
const vermelho = "#BC351F";
const moeda = valor => Number.isFinite(valor)
  ? valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replaceAll("\u00a0", " ")
  : "Não informado";

export function criarRelatorio(calculo, resultado, profissao, data) {
  const { pf, pj, diferenca, maisVantajoso } = resultado;
  const pdf = new jsPDF({ unit: "mm", format: "a4" });

  // Cada texto ocupa uma linha dentro da largura reservada, inclusive valores em reais.
  function texto(valor, x, y, largura, tamanho = 11, negrito = false, cor = azul, align = "left") {
    const linha = String(valor ?? "Não informado").replace(/\s+/g, " ");
    pdf.setFont("helvetica", negrito ? "bold" : "normal").setFontSize(tamanho);
    const ajuste = Math.min(1, largura / pdf.getTextWidth(linha));
    pdf.setFontSize(tamanho * ajuste).setTextColor(cor);
    pdf.text(linha, x, y, { align });
  }

  function caixa(x, y, largura, altura, cor = fundo) {
    pdf.setFillColor(cor).roundedRect(x, y, largura, altura, 2, 2, "F");
  }

  function pagina(numero, titulo) {
    if (numero > 1) pdf.addPage();
    texto("NAF  /  Universidade Christus", 16, 18, 90, 12, true, vermelho);
    texto(`Emitido em ${data} (Fortaleza)`, 194, 18, 86, 9, false, cinza, "right");
    texto(titulo, 16, 33, 178, 22, true);
    caixa(16, 40, 178, 13, "#FFF1DF");
    texto("Aviso de estimativa", 21, 48, 36, 10, true, "#78350F");
    texto("Os valores são aproximados e não substituem a orientação contábil.", 61, 48, 128, 10, false, "#78350F");
    pdf.setDrawColor("#CDD6E0").line(16, 273, 194, 273);
    texto("NAF  /  Núcleo de Apoio Contábil e Fiscal", 16, 281, 140, 9, false, cinza);
    texto(`${numero} / 2`, 194, 281, 20, 9, true, azul, "right");
  }

  function dados(y, linhas) {
    caixa(16, y, 178, linhas.length * 10 + 6);
    linhas.forEach(([nome, valor], i) => {
      texto(nome, 21, y + 9 + i * 10, 90, 11, false, cinza);
      texto(valor, 189, y + 9 + i * 10, 75, 11, true, azul, "right");
    });
  }

  const fator = Number.isFinite(pj.fatorR)
    ? pj.fatorR.toLocaleString("pt-BR", { style: "percent", maximumFractionDigits: 2 })
    : null;
  pagina(1, "Comparativo tributário PF × PJ");
  texto("Dados da simulação", 16, 67, 178, 14, true);
  dados(73, [
    ["Profissão", profissao],
    ["Faturamento mensal", moeda(calculo.faturamento)],
    ["Custos dedutíveis", moeda(calculo.custos)],
    ...(fator ? [["Folha mensal", moeda(pj.folha)]] : []),
  ]);

  caixa(16, 127, 178, 35, azul);
  texto("CENÁRIO MAIS VANTAJOSO", 22, 139, 83, 9, true, "#FFFFFF");
  texto(maisVantajoso, 22, 153, 83, 17, true, "#FFFFFF");
  texto("ECONOMIA MENSAL ESTIMADA", 188, 139, 78, 9, true, "#FFFFFF", "right");
  texto(moeda(diferenca), 188, 153, 78, 17, true, "#FFFFFF", "right");

  texto("Tributos mensais por regime", 16, 180, 178, 14, true);
  const maior = Math.max(pf.imposto, pj.total, 0);
  const regimes = [
    ["Pessoa Física (PF)", pf.imposto, "#2563EB"],
    ["Pessoa Jurídica (PJ)", pj.total, vermelho],
  ];
  regimes.forEach(([nome, valor, cor], i) => {
    const y = 197 + 32 * i;
    texto(nome, 16, y, 85, 12, true);
    texto(moeda(valor), 194, y, 85, 13, true, cor, "right");
    pdf.setFillColor(fundo).rect(16, y + 5, 178, 8, "F");
    if (maior > 0 && valor > 0) pdf.setFillColor(cor).rect(16, y + 5, 178 * valor / maior, 8, "F");
  });
  texto("As barras comparam os totais mensais na mesma escala.", 16, 255, 178, 10, false, cinza);

  pagina(2, "Memória de cálculo");
  texto("Enquadramento da Pessoa Jurídica", 16, 67, 178, 14, true);
  dados(73, [
    ["Simples Nacional", pj.anexo ?? "Anexo não registrado"],
    ["Alíquota PJ", pj.aliquota],
    ...(fator ? [
      ["Folha mensal", moeda(pj.folha)],
      ["Faturamento mensal", moeda(calculo.faturamento)],
      ["Fator R (folha / faturamento)", fator],
    ] : []),
  ]);

  function tabela(y, titulo, linhas, total) {
    texto(titulo, 16, y, 178, 14, true);
    const colunas = [[21, 50], [116, 42], [149, 30], [189, 37]];
    const cabecalho = ["Tributo", "Base de cálculo", "Alíquota", "Valor"];
    [cabecalho, ...linhas].forEach((linha, i) => {
      const topo = y + 5 + i * 12;
      caixa(16, topo, 178, 12, i ? fundo : azul);
      linha.forEach((valor, j) => {
        const [x, largura] = colunas[j];
        texto(valor, x, topo + 7.5, largura, 10, !i || j === 3, i ? azul : "#FFFFFF", j ? "right" : "left");
      });
    });
    const fim = y + 25 + linhas.length * 12;
    texto("Total mensal", 21, fim, 80, 11, true);
    texto(moeda(total), 189, fim, 75, 12, true, azul, "right");
  }

  tabela(142, "Pessoa Física (PF)", [
    ["IRPF", moeda(pf.base), pf.faixa, moeda(pf.imposto)],
  ], pf.imposto);
  if (pf.faixa) texto(`Parcela a deduzir do IRPF: ${moeda(pf.parcelaDedutivel)}`, 21, 188, 168, 10, false, cinza);
  tabela(205, "Pessoa Jurídica (PJ)", [
    ["Simples Nacional", moeda(calculo.faturamento), pj.aliquota, moeda(pj.simples)],
    ["INSS sobre pró-labore", moeda(pj.salarioBase), pj.inss == null ? null : "11%", moeda(pj.inss)],
  ], pj.total);
  return pdf;
}
