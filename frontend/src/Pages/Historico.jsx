import { useState, useEffect } from "react";
import Footer from "../components/Footer";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import { gerarCsvHistorico, nomeArquivoHistorico } from "../utils/historicoCsv";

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

export default function Historico({ abrirSimulacao }) {
  const [calculos, setCalculos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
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
    if (!token) return;
    const controller = new AbortController();
    const buscarHistorico = async () => {
      try {
        const response = await api.get("/calculos/historico", { signal: controller.signal });
        setCalculos(response.data);
      } catch (err) {
        if (controller.signal.aborted) return;
        console.error("Erro ao buscar histórico:", err);
        setErro("Não foi possível carregar o seu histórico de simulações.");
      } finally {
        if (!controller.signal.aborted) setCarregando(false);
      }
    };

    buscarHistorico();
    return () => controller.abort();
  }, [token]);

  const exportarHistorico = () => {
    setMensagemExportacao("");
    setErroExportacao("");

    try {
      const arquivo = new Blob([gerarCsvHistorico(calculos)], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(arquivo);
      const link = document.createElement("a");
      link.href = url;
      link.download = nomeArquivoHistorico();
      link.style.display = "none";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMensagemExportacao(`${calculos.length} simulação(ões) exportada(s).`);
    } catch (exportError) {
      console.error("Erro ao exportar histórico:", exportError);
      setErroExportacao("Não foi possível gerar o arquivo CSV.");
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
            {erro}
          </p>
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
                <p className="text-sm text-gray-600">A exportação inclui todos os registros carregados do seu histórico.</p>
                <button
                  type="button"
                  onClick={exportarHistorico}
                  className="rounded-xl bg-naf-blue px-5 py-2.5 font-bold text-white shadow-sm transition hover:bg-[#0c1825] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-naf-red"
                >
                  Exportar histórico ({calculos.length})
                </button>
              </div>
              <p role="status" className="empty:sr-only mb-3 text-sm text-naf-ok">{mensagemExportacao}</p>
              <p aria-live="assertive" aria-atomic="true" className="empty:sr-only mb-3 text-sm text-naf-alert">{erroExportacao}</p>
              <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label="Simulações salvas">
                {calculos.map((item) => {
                  const data = new Date(item.createdAt);
                  const dataFormatada = Number.isNaN(data.getTime()) ? "data indisponível" : dataHora.format(data);
                  const titulo = `${nomesProfissao[item.tipoProfissao] || item.tipoProfissao}, ${dataFormatada}`;
                  return (
                    <li key={item.id} className="min-w-0 rounded-xl border border-naf-line bg-naf-surface p-4 text-sm text-naf-body">
                      <h2 className="mb-3 font-bold text-naf-ink">{titulo}</h2>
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
                        onClick={() => {
                          abrirSimulacao(item);
                          navigate("/comparativo");
                        }}
                      >
                        Abrir comparativo<span className="sr-only"> de {titulo}</span>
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
