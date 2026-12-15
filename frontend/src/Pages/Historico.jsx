import { useState, useEffect, useRef } from "react";
import Footer from "../components/Footer";
import { useNavigate } from "react-router-dom";
import useSimulacao from "../hooks/useSimulacao";
import { gerarCsvHistorico, gerarExcelHistorico, nomeArquivoHistorico } from "../utils/historicoCsv";

const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const percentual = new Intl.NumberFormat("pt-BR", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 2 });
const dataHora = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });
const nomesProfissao = {
  psicologo: "Psicologia",
  arquiteto: "Arquitetura",
  advogado: "Advocacia",
  medico: "Medicina",
  dentista: "Odontologia",
};

function detalhesDaSimulacao(item) {
  return [
    ["Faturamento", moeda.format(item.faturamento)],
    ["Livro Caixa (PF)", item.custos == null ? "Não informado" : moeda.format(item.custos)],
    ["Imposto PF", moeda.format(item.impostoPF)],
    ["Imposto PJ", moeda.format(item.impostoPJ)],
    ["Folha", item.folha == null ? "Não informada" : moeda.format(item.folha)],
    ["Fator R", item.fatorR == null ? "Não registrado" : percentual.format(item.fatorR)],
    ["Anexo PJ", item.anexo || "Não registrado"],
    ["Melhor opção", item.melhorOpcao.includes("PJ") ? "PJ" : "PF"],
    ["Economia", moeda.format(item.economiaMensal)],
  ];
}

function tituloSimulacao(item) {
  const data = new Date(item.createdAt);
  const horario = Number.isNaN(data.getTime()) ? "data indisponível" : dataHora.format(data);
  return `${nomesProfissao[item.tipoProfissao] || item.tipoProfissao}, ${horario}`;
}

function Comparacao({ itens }) {
  const colunas = itens.map(detalhesDaSimulacao);
  return (
    <section id="comparacao" tabIndex={-1} className="mb-5 scroll-mt-4 rounded-xl border border-naf-line">
      <table className="w-full table-fixed text-center text-xs text-naf-ink [overflow-wrap:anywhere] sm:text-sm">
        <caption className="p-3 text-base font-bold">Comparação de simulações</caption>
        <thead>
          <tr>
            {itens.map((item) => (
              <th key={item.id} scope="col" className="bg-naf-blue px-1 py-3 text-white">
                {tituloSimulacao(item)}
              </th>
            ))}
          </tr>
        </thead>
        {colunas[0].map(([rotulo], indice) => (
          <tbody key={rotulo}>
            <tr>
              <th scope="rowgroup" colSpan={itens.length} className="bg-naf-light py-1">{rotulo}</th>
            </tr>
            <tr>
              {colunas.map((coluna, posicao) => (
                <td key={itens[posicao].id} className="px-1 py-2 tabular-nums">{coluna[indice][1]}</td>
              ))}
            </tr>
          </tbody>
        ))}
      </table>
    </section>
  );
}

export default function Historico() {
  const { historico, carregarHistorico, consultarSimulacao, excluirSimulacao } = useSimulacao();
  const { calculos, carregando, erro } = historico;
  const [acao, setAcao] = useState(null);
  const [aviso, setAviso] = useState("");
  const [erroAcao, setErroAcao] = useState("");
  const consulta = useRef(null);
  const status = useRef(null);
  useEffect(() => () => consulta.current?.abort(), []);

  const [selecao, setSelecao] = useState([]);
  const selecionadas = calculos.filter((item) => selecao.includes(item.id));
  const [mensagemExportacao, setMensagemExportacao] = useState("");
  const [erroExportacao, setErroExportacao] = useState("");
  const [isVisible, setIsVisible] = useState(false);
  
  const token = localStorage.getItem("token");
  const navigate = useNavigate();

  useEffect(() => {
    if (!token) {
      navigate("/login", { replace: true, state: { from: "/historico" } });
    }
  }, [token, navigate]);

  useEffect(() => {
    const timer = setTimeout(() => setIsVisible(true), 100);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (token) return carregarHistorico();
  }, [token, carregarHistorico]);

  async function abrir(id) {
    const controller = new AbortController();
    consulta.current = controller;
    setAcao({ id, tipo: "abrir" });
    setErroAcao("");
    setAviso("");
    try {
      await consultarSimulacao(id, controller.signal);
      if (!controller.signal.aborted) navigate("/comparativo");
    } catch (error) {
      if (!controller.signal.aborted) {
        setErroAcao(error.response?.data?.error || "Não foi possível abrir a simulação.");
      }
    } finally {
      setAcao(null);
    }
  }

  async function excluir(item) {
    const titulo = tituloSimulacao(item);
    if (!window.confirm(`Excluir a simulação de ${titulo}, com faturamento de ${moeda.format(item.faturamento)}? Esta ação é permanente.`)) return;
    setAcao({ id: item.id, tipo: "excluir" });
    setErroAcao("");
    setAviso("");
    setMensagemExportacao("");
    try {
      await excluirSimulacao(item.id);
      setSelecao((atual) => atual.filter((id) => id !== item.id));
      setAviso(`Simulação de ${titulo} excluída.`);
      status.current?.focus();
    } catch (error) {
      setErroAcao(error.response?.data?.error || "Não foi possível excluir a simulação. Tente novamente.");
    } finally {
      setAcao(null);
    }
  }

  function alternarSelecao(id) {
    setSelecao((atual) => {
      if (atual.includes(id)) return atual.filter((valor) => valor !== id);
      return atual.length < 3 ? [...atual, id] : atual;
    });
  }

  const [exportando, setExportando] = useState(false);

  const exportarHistorico = async (formato) => {
    setMensagemExportacao("");
    setErroExportacao("");

    try {
      setExportando(true);
      setMensagemExportacao("Preparando arquivo...");
      const arquivo = formato === "xlsx" ? await gerarExcelHistorico(calculos) : new Blob([gerarCsvHistorico(calculos)], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(arquivo);
      const link = document.createElement("a");
      link.href = url;
      link.download = nomeArquivoHistorico(new Date(), formato);
      link.style.display = "none";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMensagemExportacao(`${calculos.length} registro(s) exportado(s) em ${formato.toUpperCase()}.`);
    } catch (exportError) {
      console.error("Erro ao exportar histórico:", exportError);
      setMensagemExportacao("");
      setErroExportacao(`Não foi possível gerar o arquivo ${formato.toUpperCase()}.`);
    } finally {
      setExportando(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-naf-light">

      <main className="flex flex-grow flex-col items-center px-4 py-10">
        {/* Cabeçalho */}
        <div className={`text-center mb-8 transition-all duration-[700ms] ease-out delay-[200ms] ${isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}>
          <h1 className="mb-2 text-3xl font-bold text-naf-blue">Suas Simulações Salvas</h1>
          <p className="text-naf-gray font-medium max-w-xl mx-auto">
            Confira abaixo o histórico de todos os cálculos e comparativos tributários guardados em sua conta.
          </p>
        </div>

        {/* Listagem / Tabela */}
        <div className={`w-full max-w-5xl rounded-3xl border border-gray-200 bg-white p-4 shadow-xl transition-all duration-[700ms] ease-out delay-[400ms] sm:p-6 md:p-8 ${isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}>
          
          <p role="status" className="empty:sr-only py-4 text-center font-medium text-naf-body">
            {carregando ? "Carregando histórico de simulações." : !erro && `${calculos.length} simulação(ões) no histórico.`}
          </p>
          <p aria-live="assertive" aria-atomic="true" className="empty:sr-only py-4 text-center font-semibold text-naf-alert">
            {erro || erroAcao}
          </p>
          <p ref={status} tabIndex={-1} role="status" className="empty:sr-only mb-3 text-center text-naf-ok">{aviso}</p>
          {!carregando && !erro && (calculos.length === 0 ? (
            <div className="text-center py-12">
              <svg className="w-16 h-16 text-naf-gray/40 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
              <p className="text-naf-gray font-medium text-lg">Você ainda não realizou nenhuma simulação.</p>
              <button onClick={() => navigate("/")} className="mt-4 px-6 py-2.5 bg-naf-red text-white font-bold rounded-xl hover:bg-[#a62b18] transition shadow-md">
                Fazer Primeiro Cálculo
              </button>
            </div>
          ) : (
            <>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-naf-body">Exportar histórico ({calculos.length} registros)</p>
                <div className="flex flex-wrap gap-2">
                  {["csv", "xlsx"].map(formato => (
                    <button
                      key={formato}
                      type="button"
                      disabled={exportando}
                      onClick={() => exportarHistorico(formato)}
                      className="rounded-xl bg-naf-blue px-5 py-2.5 font-bold text-white shadow-sm transition hover:bg-[#0c1825] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-naf-red disabled:opacity-60"
                    >
                      {formato === "csv" ? "Baixar CSV" : "Baixar Excel (.xlsx)"}
                    </button>
                  ))}
                </div>
              </div>
              <p role="status" className="empty:sr-only mb-3 text-sm text-naf-ok">{mensagemExportacao}</p>
              <p aria-live="assertive" aria-atomic="true" className="empty:sr-only mb-3 text-sm text-naf-alert">{erroExportacao}</p>
              {calculos.length >= 2 && (
                <div className="mb-4 flex flex-wrap items-center gap-3 text-sm text-naf-body">
                  <p role="status">
                    {selecao.length === 0
                      ? "Selecione duas ou três simulações para comparar."
                      : `${selecao.length} de 3 selecionadas para comparação.`}
                  </p>
                  {selecao.length > 0 && (
                    <button type="button" onClick={() => setSelecao([])} className="font-semibold underline">
                      Limpar seleção
                    </button>
                  )}
                </div>
              )}
              {selecionadas.length >= 2 && <Comparacao itens={selecionadas} />}
              <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label="Simulações salvas">
                {calculos.map((item) => {
                  const titulo = tituloSimulacao(item);
                  const marcada = selecao.includes(item.id);
                  const bloqueada = !marcada && selecao.length >= 3;
                  return (
                    <li key={item.id} className="min-w-0 rounded-xl border border-naf-line bg-naf-surface p-4 text-sm text-naf-body">
                      <h2 className="mb-3 font-bold text-naf-ink">{titulo}</h2>
                      {calculos.length >= 2 && (
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <label className="flex items-center gap-2 font-semibold">
                            <input
                              type="checkbox"
                              className="size-5 accent-naf-blue"
                              checked={marcada}
                              disabled={bloqueada}
                              onChange={() => alternarSelecao(item.id)}
                            />
                            {bloqueada ? "Limite de 3 atingido" : "Comparar"}
                            <span className="sr-only"> {titulo}</span>
                          </label>
                          {marcada && selecionadas.length >= 2 && (
                            <a href="#comparacao" className="underline">Ver comparação</a>
                          )}
                        </div>
                      )}
                      <dl className="space-y-2">
                        {detalhesDaSimulacao(item).map(([rotulo, valor]) => (
                          <div key={rotulo} className="flex flex-wrap justify-between gap-x-3">
                            <dt>{rotulo}</dt>
                            <dd className="font-medium text-naf-ink">{valor}</dd>
                          </div>
                        ))}
                      </dl>
                      <button
                        type="button"
                        className="mt-4 rounded font-semibold text-naf-blue underline"
                        disabled={Boolean(acao)}
                        onClick={() => abrir(item.id)}
                      >
                        {acao?.id === item.id && acao.tipo === "abrir" ? "Abrindo..." : "Abrir comparativo"}
                        <span className="sr-only"> de {titulo}</span>
                      </button>
                      <button
                        type="button"
                        className="mt-4 ml-3 rounded font-semibold text-naf-alert underline disabled:opacity-60"
                        disabled={Boolean(acao)}
                        onClick={() => excluir(item)}
                      >
                        {acao?.id === item.id && acao.tipo === "excluir" ? "Excluindo..." : "Excluir"}
                        <span className="sr-only"> simulação de {titulo}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          ))}
        </div>
      </main>

      <Footer />
    </div>
  );
}
