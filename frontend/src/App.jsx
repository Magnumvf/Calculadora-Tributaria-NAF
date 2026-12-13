import { useEffect, useRef, useState } from "react";
import Calculadora from "./Pages/Calculadora";
import { resultadoComparativo } from "./utils/resultadoComparativo";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import Navbar from "./components/Navbar";
import Faq from "./Pages/Faq";
import Sobre from "./Pages/Sobre";
import NaoEncontrada from "./Pages/NaoEncontrada";
import Landing from "./Pages/Landing";
import Login from "./Pages/Login";
import Cadastro from "./Pages/Cadastro";
import RecuperarSenha from "./Pages/RecuperarSenha";
import RedefinirSenha from "./Pages/RedefinirSenha";
import Home from "./Pages/Home";
import CalculoPF from "./Pages/CalculoPF";
import CalculoPJ from "./Pages/CalculoPJ";
import Comparativo from "./Pages/Comparativo";
import Historico from "./Pages/Historico";

const formularioInicial = { profissao: "psicologo", renda: "", custos: "", folha: "" };

const titulos = {
  "/": "Calculadora",
  "/inicio": "Início",
  "/login": "Entrar",
  "/cadastro": "Criar conta",
  "/recuperarsenha": "Recuperar senha",
  "/redefinir-senha": "Definir nova senha",
  "/faq": "Perguntas frequentes",
  "/sobre": "Sobre o NAF",
  "/home": "Painel",
  "/calculo-pf": "Cálculo PF",
  "/calculo-pj": "Cálculo PJ",
  "/comparativo": "Comparativo",
  "/historico": "Histórico",
};

function Aplicacao() {
  const { pathname } = useLocation();
  const conteudo = useRef(null);
  const rotaAnterior = useRef(pathname);

  useEffect(() => {
    document.title = `${titulos[pathname.toLowerCase()] || "Página não encontrada"} | Calculadora Tributária NAF`;
    if (rotaAnterior.current !== pathname) conteudo.current?.focus();
    rotaAnterior.current = pathname;
  }, [pathname]);

  const [formulario, setFormulario] = useState(formularioInicial);
  const [simulacao, setSimulacao] = useState(null);

  function abrirSimulacao(calculo) {
    setSimulacao({ calculo, resultado: resultadoComparativo(calculo) });
    setFormulario({ profissao: calculo.tipoProfissao, renda: String(calculo.faturamento), custos: String(calculo.custos ?? 0), folha: calculo.folha != null ? String(calculo.folha) : "" });
  }

  function limparSessao() {
    setFormulario(formularioInicial);
    setSimulacao(null);
  }

  return (
    <>
      <a className="skip-link" href="#conteudo-principal">Pular para o conteúdo</a>
      <Navbar onLogout={limparSessao} />
      <div id="conteudo-principal" ref={conteudo} tabIndex={-1}>
        <Routes>
          <Route path="/" element={<Calculadora formulario={formulario} setFormulario={setFormulario} abrirSimulacao={abrirSimulacao} />} />
          <Route path="/inicio" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/cadastro" element={<Cadastro />} />
          <Route path="/RecuperarSenha" element={<RecuperarSenha />} />
          <Route path="/redefinir-senha" element={<RedefinirSenha onRedefinir={limparSessao} />} />
          <Route path="/faq" element={<Faq />} />
          <Route path="/sobre" element={<Sobre />} />
          <Route path="/Home" element={<Home />} />
          <Route path="/calculo-pf" element={<CalculoPF />} />
          <Route path="/calculo-pj" element={<CalculoPJ />} />
          <Route path="/comparativo" element={<Comparativo key={simulacao?.calculo.id || "vazio"} simulacao={simulacao} />} />
          <Route path="/historico" element={<Historico abrirSimulacao={abrirSimulacao} />} />
          <Route path="*" element={<NaoEncontrada />} />
        </Routes>
      </div>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Aplicacao />
    </BrowserRouter>
  );
}
