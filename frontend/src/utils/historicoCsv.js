const formatarMoeda = (valor) => {
  if (valor === null || valor === undefined || valor === "") return "";
  return Number(valor).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const formatarData = (valor) => {
  if (!valor) return "";
  const data = new Date(valor);
  return Number.isNaN(data.getTime()) ? "" : data.toLocaleString("pt-BR");
};

const formatarProfissao = (valor) => ({
  psicologo: "Psicólogo(a)",
  arquiteto: "Arquiteto(a)",
  advogado: "Advogado(a)",
  medico: "Médico(a)",
  dentista: "Dentista"
}[valor?.toLowerCase()] || valor || "");

const escaparCampo = (valor) => `"${String(valor ?? "").replaceAll('"', '""').replace(/[\r\n]/g, " ")}"`;

const colunas = [
  ["Data da simulação", "createdAt", "data"],
  ["Profissão", "tipoProfissao"],
  ["Faturamento mensal (R$)", "faturamento", "moeda"],
  ["Custos dedutíveis (R$)", "custos", "moeda"],
  ["Folha mensal para Fator R (R$)", "folha", "moeda"],
  ["Fator R", "fatorR", "percentual"],
  ["Anexo tributário", "anexo"],
  ["Alíquota PJ", "aliquotaPJ", "percentual"],
  ["Imposto PF (R$)", "impostoPF", "moeda"],
  ["Imposto PJ (R$)", "impostoPJ", "moeda"],
  ["Cenário mais vantajoso", "melhorOpcao"],
  ["Economia mensal (R$)", "economiaMensal", "moeda"]
];

const percentual = new Intl.NumberFormat("pt-BR", {
  style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 2,
});

function valorCampo(item, campo, tipo) {
  const valor = item[campo];
  if (valor == null || valor === "") return null;
  if (tipo === "data") return formatarData(valor);
  if (tipo) return Number.isFinite(Number(valor)) ? Number(valor) : null;
  return campo === "tipoProfissao" ? formatarProfissao(valor) : valor;
}

function campoCsv(item, campo, tipo) {
  const valor = valorCampo(item, campo, tipo);
  if (valor == null) return "";
  if (tipo === "moeda") return formatarMoeda(valor);
  if (tipo === "percentual") return percentual.format(valor);
  return /^\s*[=+@-]/.test(valor) ? "'" + valor : valor;
}

export async function gerarExcelHistorico(registros) {
  const { default: escrever } = await import("write-excel-file/universal-single-thread");
  const cabecalho = colunas.map(([value]) => ({
    value, fontWeight: "bold", backgroundColor: "#132436", color: "#FFFFFF",
  }));
  const linhas = registros.map(item => colunas.map(([, campo, tipo]) => {
    const value = valorCampo(item, campo, tipo);
    if (typeof value !== "number") return value;
    return { value, format: tipo === "moeda" ? "#,##0.00" : "0.0#%" };
  }));
  return escrever([cabecalho, ...linhas], {
    sheet: "Histórico", stickyRowsCount: 1,
    columns: colunas.map(([titulo]) => ({ width: Math.max(23, titulo.length + 5) })),
  }).toBlob();
}

export function gerarCsvHistorico(registros) {
  const linhas = [
    "sep=;",
    colunas.map(([titulo]) => escaparCampo(titulo)).join(";"),
    ...registros.map((item) => colunas.map(([, campo, tipo]) => escaparCampo(campoCsv(item, campo, tipo))).join(";"))
  ];

  return `\uFEFF${linhas.join("\r\n")}`;
}

export function nomeArquivoHistorico(data = new Date(), formato = "csv") {
  const dia = [data.getFullYear(), String(data.getMonth() + 1).padStart(2, "0"), String(data.getDate()).padStart(2, "0")].join("-");
  return `historico_calculadora_tributaria_${dia}.${formato}`;
}
