// Regras de negócio do cálculo tributário — isoladas das rotas e dos
// controladores (exigência do edital 2.5). Toda a lógica de PF x PJ reside aqui,
// no back-end. Os parâmetros podem ser injetados (a partir da tabela
// ParametroTributario); quando ausentes, usam-se os padrões de 2026 abaixo.
//
// IMPORTANTE: as regras de 2025 (redutor do IRPF — Lei 15.270/2025 — e as
// alíquotas de transição de CBS/IBS — LC 214/2025) estão estruturadas e
// parametrizadas, porém INATIVAS por padrão (ativo=false), aguardando os
// números oficiais das "Diretivas de cálculo" do edital. Basta preencher o
// seed (ParametroTributario) e marcar ativo=true para ligá-las, sem alterar
// este arquivo.

const PARAMETROS_PADRAO = {
  // IRPF 2026 — faixa: { limite (teto da base), aliquota, deducao }
  irpf: [
    { limite: 2428.8, aliquota: 0, deducao: 0 },
    { limite: 2826.65, aliquota: 0.075, deducao: 182.16 },
    { limite: 3751.05, aliquota: 0.15, deducao: 394.16 },
    { limite: 4664.68, aliquota: 0.225, deducao: 675.49 },
    { limite: Infinity, aliquota: 0.275, deducao: 908.73 },
  ],
  simples: { anexoIII: 0.06, anexoIV: 0.045, anexoV: 0.155 },
  fatorR: { limite: 0.28 },
  inss: { aliquota: 0.11, baseProLabore: 0.28, salarioMinimo: 1621 },
  // Lei 15.270/2025 — redutor do IRPF. Preencher com as diretivas do edital.
  redutorIRPF: { ativo: false, isencaoAte: 0, reducaoAte: 0, coeficiente: 0, constante: 0 },
  // LC 214/2025 — alíquotas de transição de 2026. Preencher com as diretivas.
  cbs: { ativo: false, aliquota: 0 },
  ibs: { ativo: false, aliquota: 0 },
};

function mesclarParametros(parciais) {
  if (!parciais) return PARAMETROS_PADRAO;
  return {
    irpf: parciais.irpf ?? PARAMETROS_PADRAO.irpf,
    simples: { ...PARAMETROS_PADRAO.simples, ...parciais.simples },
    fatorR: { ...PARAMETROS_PADRAO.fatorR, ...parciais.fatorR },
    inss: { ...PARAMETROS_PADRAO.inss, ...parciais.inss },
    redutorIRPF: { ...PARAMETROS_PADRAO.redutorIRPF, ...parciais.redutorIRPF },
    cbs: { ...PARAMETROS_PADRAO.cbs, ...parciais.cbs },
    ibs: { ...PARAMETROS_PADRAO.ibs, ...parciais.ibs },
  };
}

// Redutor do IRPF (Lei 15.270/2025). Enquanto inativo, não altera o imposto.
function aplicarRedutorIRPF(imposto, base, redutor) {
  if (!redutor?.ativo) return { imposto, reducao: 0 };
  if (base <= redutor.isencaoAte) return { imposto: 0, reducao: imposto };
  if (base <= redutor.reducaoAte) {
    const reducao = Math.max(0, redutor.constante - redutor.coeficiente * base);
    const novo = Math.max(0, imposto - reducao);
    return { imposto: novo, reducao: imposto - novo };
  }
  return { imposto, reducao: 0 };
}

function impostoPessoaFisica(renda, custos, parametros) {
  const p = mesclarParametros(parametros);
  const base = Math.max(0, renda - (custos || 0));
  const faixa = p.irpf.find((f) => base <= f.limite) || p.irpf[p.irpf.length - 1];
  let imposto = Math.max(0, base * faixa.aliquota - faixa.deducao);
  const { imposto: comRedutor, reducao } = aplicarRedutorIRPF(imposto, base, p.redutorIRPF);
  imposto = comRedutor;
  return {
    base,
    aliquota: faixa.aliquota,
    deducao: faixa.deducao,
    reducaoIRPF: reducao,
    imposto,
  };
}

function impostoPessoaJuridica(renda, perfil, parametros) {
  const p = mesclarParametros(parametros);
  const { usaFatorR = false, folha = 0, anexoPadrao = "Anexo III", aliquotaPadrao = 0.06 } = perfil || {};

  let aliquota = aliquotaPadrao ?? 0.06;
  let anexo = anexoPadrao ?? "Anexo III";
  let fatorR = null;

  if (usaFatorR) {
    fatorR = renda > 0 ? Number(folha) / renda : 0;
    if (fatorR >= p.fatorR.limite) {
      aliquota = p.simples.anexoIII;
      anexo = "Anexo III";
    } else {
      aliquota = p.simples.anexoV;
      anexo = "Anexo V";
    }
  }

  const simples = renda * aliquota;
  const salarioBase = Math.max(renda * p.inss.baseProLabore, p.inss.salarioMinimo);
  const inss = salarioBase * p.inss.aliquota;

  // Transição CBS/IBS (LC 214/2025). Inativas por padrão.
  const cbs = p.cbs.ativo ? renda * p.cbs.aliquota : 0;
  const ibs = p.ibs.ativo ? renda * p.ibs.aliquota : 0;

  const total = simples + inss + cbs + ibs;
  return { aliquota, anexo, fatorR, simples, salarioBase, inss, cbs, ibs, total };
}

// Executa o comparativo completo e devolve os totais + a memória de cálculo.
function simular(entrada, parametros) {
  const { tipoProfissao, faturamento, custos = 0, folha, profissao } = entrada;
  const renda = Number(faturamento);
  const custosNum = Number(custos) || 0;

  const pf = impostoPessoaFisica(renda, custosNum, parametros);
  const pj = impostoPessoaJuridica(
    renda,
    {
      usaFatorR: Boolean(profissao?.usaFatorR),
      folha,
      anexoPadrao: profissao?.anexoPadrao,
      aliquotaPadrao: profissao?.aliquotaPadrao,
    },
    parametros,
  );

  const economiaMensal = Math.abs(pj.total - pf.imposto);
  const melhorOpcao = pj.total < pf.imposto ? "Pessoa Jurídica (PJ)" : "Pessoa Física (PF)";

  return {
    impostoPF: pf.imposto,
    impostoPJ: pj.total,
    melhorOpcao,
    economiaMensal,
    fatorR: pj.fatorR,
    anexo: pj.anexo,
    aliquotaPJ: pj.aliquota,
    memoriaCalculo: {
      profissao: tipoProfissao,
      renda,
      custos: custosNum,
      folha: profissao?.usaFatorR ? Number(folha) : null,
      pf,
      pj,
    },
  };
}

module.exports = {
  PARAMETROS_PADRAO,
  mesclarParametros,
  impostoPessoaFisica,
  impostoPessoaJuridica,
  aplicarRedutorIRPF,
  simular,
};
