// Ponto de equilíbrio: faixa de renda em que a Pessoa Jurídica passa a ser
// mais vantajosa que a Pessoa Física. As fórmulas reproduzem exatamente a
// lógica do backend (calculoController) para que o gráfico seja coerente com
// o valor persistido da simulação.

const PROFISSOES_FATOR_R = ["medico", "dentista"];
const SALARIO_MINIMO = 1621;
const ALIQUOTA_INSS = 0.11;

// IRPF 2026 (mesmas faixas e parcelas dedutíveis do backend).
export function impostoPessoaFisica(renda, custos = 0) {
  const base = renda - custos;
  let imposto = 0;
  if (base <= 2428.8) imposto = 0;
  else if (base <= 2826.65) imposto = base * 0.075 - 182.16;
  else if (base <= 3751.05) imposto = base * 0.15 - 394.16;
  else if (base <= 4664.68) imposto = base * 0.225 - 675.49;
  else imposto = base * 0.275 - 908.73;
  return imposto <= 0 ? 0 : imposto;
}

// Simples Nacional 2026 + INSS sobre o pró-labore (igual ao backend).
export function impostoPessoaJuridica(renda, { profissao, folha } = {}) {
  const prof = (profissao || "").toLowerCase();
  const usaFatorR = PROFISSOES_FATOR_R.includes(prof);

  let aliquota = 0.06; // padrão: Anexo III
  let anexo = "Anexo III";
  let fatorR = null;

  if (prof === "advogado") {
    aliquota = 0.045;
    anexo = "Anexo IV";
  } else if (usaFatorR) {
    fatorR = renda > 0 ? Number(folha) / renda : 0;
    if (fatorR >= 0.28) {
      aliquota = 0.06;
      anexo = "Anexo III";
    } else {
      aliquota = 0.155;
      anexo = "Anexo V";
    }
  }

  const simples = renda * aliquota;
  const salarioBase = Math.max(renda * 0.28, SALARIO_MINIMO);
  const inss = salarioBase * ALIQUOTA_INSS;

  return { total: simples + inss, simples, inss, aliquota, anexo, fatorR };
}

// Interpola a renda exata em que as duas curvas se cruzam entre dois pontos.
function interpolarCruzamento(a, b) {
  const difA = a.pj - a.pf;
  const difB = b.pj - b.pf;
  if (difA === difB) return b.renda;
  const t = difA / (difA - difB);
  return a.renda + t * (b.renda - a.renda);
}

/**
 * Gera os pontos do gráfico e identifica o ponto de equilíbrio (primeira renda,
 * em ordem crescente, em que a PJ passa a custar menos ou igual à PF).
 *
 * @param {object} calculo  Simulação com { tipoProfissao, custos, folha }.
 * @param {object} [opcoes] { rendaMin, rendaMax, passo }.
 */
export function pontoEquilibrio(calculo, opcoes = {}) {
  const { tipoProfissao, custos = 0, folha } = calculo || {};
  const rendaMin = Number.isFinite(opcoes.rendaMin) ? opcoes.rendaMin : 500;
  const rendaMax = Number.isFinite(opcoes.rendaMax) ? opcoes.rendaMax : 15000;
  const passo = Number.isFinite(opcoes.passo) ? opcoes.passo : 250;

  const custosNum = Number(custos) || 0;
  const pontos = [];
  for (let renda = rendaMin; renda <= rendaMax + 1e-6; renda += passo) {
    const pf = impostoPessoaFisica(renda, custosNum);
    const pj = impostoPessoaJuridica(renda, { profissao: tipoProfissao, folha }).total;
    pontos.push({ renda: Math.round(renda), pf, pj });
  }

  // Procura a primeira transição PF-vantajosa -> PJ-vantajosa (pj passa a <= pf).
  let equilibrioRenda = null;
  for (let i = 1; i < pontos.length; i += 1) {
    const anterior = pontos[i - 1];
    const atual = pontos[i];
    const antesPjPior = anterior.pj > anterior.pf;
    const depoisPjMelhorOuIgual = atual.pj <= atual.pf;
    if (antesPjPior && depoisPjMelhorOuIgual) {
      equilibrioRenda = Math.round(interpolarCruzamento(anterior, atual));
      break;
    }
  }

  let status = "cruza"; // há um ponto de equilíbrio dentro da faixa
  if (equilibrioRenda === null) {
    const pjSempreMelhor = pontos.every((p) => p.pj <= p.pf);
    const pjSemprePior = pontos.every((p) => p.pj > p.pf);
    if (pjSempreMelhor) status = "pj_sempre";
    else if (pjSemprePior) status = "pf_sempre";
    else status = "sem_transicao"; // oscila (ex.: virada de anexo pelo Fator R)
  }

  return { pontos, equilibrioRenda, status, rendaMin, rendaMax, passo };
}
