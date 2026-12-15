import { useCallback, useRef, useState } from "react";
import { SimulacaoContext } from "../hooks/useSimulacao";
import api from "../services/api";
import { resultadoComparativo } from "../utils/resultadoComparativo";

const formularioInicial = { profissao: "psicologo", renda: "", custos: "", folha: "" };
const historicoInicial = { calculos: [], carregando: true, erro: "" };

async function criarCalculo(dados, signal) {
  const { data } = await api.post("/api/simulacoes", dados, { signal });
  return data.calculo;
}

async function enviarComparativo(email, calculoId) {
  const { data } = await api.post("/emails/comparativo", { email, calculoId });
  return data.message;
}

export default function SimulacaoProvider({ children }) {
  const [formulario, setFormulario] = useState(formularioInicial);
  const [simulacao, setSimulacao] = useState(null);
  const [historico, setHistorico] = useState(historicoInicial);

  const [calculando, setCalculando] = useState(false);
  const [erroCalculo, setErroCalculo] = useState("");
  const requisicao = useRef(null);
  const exclusaoPendente = useRef(null);

  const cancelarCalculo = useCallback(() => {
    requisicao.current?.abort();
    requisicao.current = null;
    setCalculando(false);
    setErroCalculo("");
  }, []);

  async function simular(dados) {
    if (requisicao.current) return false;
    const controller = new AbortController();
    requisicao.current = controller;
    setCalculando(true);
    setErroCalculo("");
    try {
      const calculo = await criarCalculo(dados, controller.signal);
      if (controller.signal.aborted) return false;
      abrirSimulacao(calculo);
      return true;
    } catch (error) {
      if (controller.signal.aborted) return false;
      setErroCalculo(error.response?.status === 401
        ? "Sua sessão expirou. Entre novamente para calcular."
        : error.response?.data?.error || "Não foi possível calcular. Tente novamente.");
      return false;
    } finally {
      if (requisicao.current === controller) {
        requisicao.current = null;
        setCalculando(false);
      }
    }
  }

  function abrirSimulacao(calculo) {
    setSimulacao({ calculo, resultado: resultadoComparativo(calculo) });
    setFormulario({
      profissao: calculo.tipoProfissao,
      renda: String(calculo.faturamento),
      custos: String(calculo.custos ?? 0),
      folha: calculo.folha == null ? "" : String(calculo.folha),
    });
  }

  function limparSessao() {
    cancelarCalculo();
    setFormulario(formularioInicial);
    setSimulacao(null);
    setHistorico(historicoInicial);
  }

  async function consultarSimulacao(id, signal) {
    const { data } = await api.get(`/api/simulacoes/${id}`, { signal });
    if (!signal.aborted) abrirSimulacao(data);
  }

  async function excluirSimulacao(id) {
    const pedido = api.delete(`/api/simulacoes/${id}`);
    exclusaoPendente.current = pedido;
    try {
      await pedido;
    } catch (error) {
      // Outra aba pode ter removido o registro enquanto o histórico estava aberto.
      if (error.response?.status !== 404 || !error.response.data?.error) throw error;
    } finally {
      exclusaoPendente.current = null;
    }
    setHistorico((atual) => ({
      ...atual,
      calculos: atual.calculos.filter((item) => item.id !== id),
    }));
    setSimulacao((atual) => atual?.calculo.id === id ? null : atual);
  }

  const carregarHistorico = useCallback(() => {
    const controller = new AbortController();
    const { signal } = controller;

    async function buscar() {
      setHistorico(historicoInicial);
      try {
        // Ao voltar à página durante uma exclusão, consulte o estado final do banco.
        if (exclusaoPendente.current) {
          await Promise.allSettled([exclusaoPendente.current]);
          if (signal.aborted) return;
        }
        const { data } = await api.get("/api/simulacoes", { signal });
        if (!signal.aborted) setHistorico({ calculos: data, carregando: false, erro: "" });
      } catch (error) {
        if (signal.aborted) return;
        setHistorico({
          calculos: [],
          carregando: false,
          erro: error.response?.data?.error || "Não foi possível carregar o seu histórico de simulações.",
        });
      }
    }

    buscar();
    return () => {
      controller.abort();
      setHistorico(historicoInicial);
    };
  }, []);

  const valor = {
    formulario, setFormulario, simulacao, abrirSimulacao, limparSessao,
    simular, cancelarCalculo, calculando, erroCalculo, setErroCalculo,
    criarCalculo, enviarComparativo, historico, carregarHistorico,
    consultarSimulacao, excluirSimulacao,
  };

  return <SimulacaoContext.Provider value={valor}>{children}</SimulacaoContext.Provider>;
}
