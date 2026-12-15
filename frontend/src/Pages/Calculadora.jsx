import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Footer from "../components/Footer";
import api from "../services/api";
import useSimulacao from "../hooks/useSimulacao";
import useValidacaoNativa from "../hooks/useValidacaoNativa";

// Lista de reserva usada só se a API estiver indisponível, para a página não quebrar.
const PROFISSOES_FALLBACK = [
  { slug: "psicologo", nome: "Psicólogo(a)", usaFatorR: false },
  { slug: "arquiteto", nome: "Arquiteto(a)", usaFatorR: false },
  { slug: "advogado", nome: "Advogado(a)", usaFatorR: false },
  { slug: "medico", nome: "Médico(a)", usaFatorR: true },
  { slug: "dentista", nome: "Dentista", usaFatorR: true },
];

export default function Calculadora() {
  const {
    formulario, setFormulario, simular, cancelarCalculo,
    calculando, erroCalculo, setErroCalculo,
  } = useSimulacao();
  useEffect(() => cancelarCalculo, [cancelarCalculo]);

  const { validacao, anunciarInvalido, limparCampo, atributosDoCampo } = useValidacaoNativa();
  const navigate = useNavigate();
  const token = localStorage.getItem("token");
  const campoClass = "w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-naf-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-naf-red";

  // Lista de profissões carregada do back-end (GET /api/profissoes).
  const [profissoes, setProfissoes] = useState(PROFISSOES_FALLBACK);
  useEffect(() => {
    let ativo = true;
    api.get("/api/profissoes")
      .then(({ data }) => {
        if (ativo && Array.isArray(data) && data.length) setProfissoes(data);
      })
      .catch(() => { /* mantém a lista de reserva se a API falhar */ });
    return () => { ativo = false; };
  }, []);

  const profissaoAtual = profissoes.find((p) => p.slug === formulario.profissao);
  const usaFatorR = Boolean(profissaoAtual?.usaFatorR);

  function atualizarCampo(event) {
    limparCampo(event);
    const { name, value } = event.target;
    setFormulario((anterior) => ({ ...anterior, [name]: value }));
    setErroCalculo("");
  }

  async function calcular(event) {
    event.preventDefault();
    if (!token) {
      navigate("/login");
      return;
    }
    const faturamento = Number(formulario.renda);
    const custos = Number(formulario.custos);
    if (!formulario.renda || !Number.isFinite(faturamento) || faturamento <= 0 || faturamento > 15000 || !Number.isFinite(custos) || custos < 0) {
      setErroCalculo("Informe renda maior que zero até R$ 15.000 e custos iguais ou maiores que zero.");
      return;
    }

    let folha;
    if (usaFatorR) {
      if (formulario.folha === "" || formulario.folha === undefined || formulario.folha === null) {
        setErroCalculo("Para médico e dentista, informe a folha de pagamento / pró-labore.");
        return;
      }
      folha = Number(formulario.folha);
      if (!Number.isFinite(folha) || folha < 0) {
        setErroCalculo("Informe uma folha de pagamento válida (igual ou maior que zero).");
        return;
      }
    }

    const sucesso = await simular({
      tipoProfissao: formulario.profissao,
      faturamento,
      custos,
      folha: usaFatorR ? folha : undefined,
    });
    if (sucesso) navigate("/comparativo");
  }

  return (
    <div className="flex flex-col min-h-screen bg-naf-light">
      <main className="flex-grow w-full max-w-4xl mx-auto px-4 py-10 text-naf-blue">
        <h1 className="text-3xl font-bold mb-4">Calculadora tributária PF × PJ</h1>
        <p className="mb-6">Preencha sua renda e seus custos para comparar os regimes.</p>
        <form onSubmit={calcular} onInvalid={anunciarInvalido} className="space-y-6 rounded-3xl border border-naf-gray/30 bg-white p-4 shadow sm:p-6 md:p-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <label htmlFor="profissao" className="block mb-2 font-medium">Profissão</label>
              <select id="profissao" name="profissao" value={formulario.profissao} disabled={calculando} onChange={atualizarCampo} className={campoClass}>
                {profissoes.map((p) => (
                  <option key={p.slug} value={p.slug}>{p.nome}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="renda" className="block mb-2 font-medium">Renda mensal (R$)</label>
              <input id="renda" name="renda" type="number" min="0.01" max="15000" step="0.01" required value={formulario.renda} disabled={calculando} onChange={atualizarCampo} {...atributosDoCampo("renda", "calculadora-validacao")} className={campoClass} />
            </div>
            <div>
              <label htmlFor="custos" className="block mb-2 font-medium">Custos mensais (R$)</label>
              <input id="custos" name="custos" type="number" min="0" step="0.01" value={formulario.custos} disabled={calculando} onChange={atualizarCampo} {...atributosDoCampo("custos", "calculadora-validacao")} className={campoClass} />
            </div>
          </div>
          {usaFatorR && (
            <div>
              <label htmlFor="folha" className="block mb-2 font-medium">Folha de pagamento / pró-labore mensal (R$)</label>
              <input id="folha" name="folha" type="number" min="0" step="0.01" required={Boolean(token)} value={formulario.folha} disabled={calculando} onChange={atualizarCampo} {...atributosDoCampo("folha", "calculadora-validacao", "calculadora-fator-r-ajuda")} className={campoClass} />
              <p id="calculadora-fator-r-ajuda" className="mt-1 text-sm text-naf-body">
                O cálculo usa os valores mensais informados. A partir de 28%, aplica-se o Anexo III. Abaixo de 28%, aplica-se o Anexo V.
              </p>
            </div>
          )}
          {!token && <p>Para calcular e salvar sua simulação, <Link to="/login" className="underline">entre na sua conta</Link> ou <Link to="/cadastro" className="underline">cadastre-se</Link>. Os campos preenchidos serão mantidos durante a navegação.</p>}
          <p id="calculadora-validacao" aria-live="assertive" aria-atomic="true" className="empty:sr-only text-naf-alert">{validacao?.mensagem}</p>
          <p aria-live="assertive" aria-atomic="true" className="empty:sr-only text-naf-alert">{erroCalculo}</p>
          <p aria-live="polite" className="sr-only">{calculando ? "Calculando a simulação." : ""}</p>
          <button type="submit" disabled={calculando} className="w-full rounded-xl bg-naf-red py-4 font-bold text-white disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-naf-blue">
            {calculando ? "Calculando..." : "Analisar vantagem tributária"}
          </button>
        </form>
      </main>
      <Footer />
    </div>
  );
}