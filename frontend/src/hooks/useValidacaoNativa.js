import { useState } from "react";

export default function useValidacaoNativa() {
  const [validacao, setValidacao] = useState(null);

  function anunciarInvalido(event) {
    const campo = event.target;
    // O navegador mantém o foco e apresenta o primeiro campo inválido.
    if (campo !== event.currentTarget.querySelector(":invalid")) return;
    const rotulo = campo.labels?.[0]?.textContent.trim();
    setValidacao({
      id: campo.id,
      mensagem: rotulo ? `${rotulo}. ${campo.validationMessage}` : campo.validationMessage,
    });
  }

  function limparCampo(event) {
    if (validacao?.id === event.target.id) setValidacao(null);
  }

  function atributosDoCampo(id, idErro, idAjuda) {
    const invalido = validacao?.id === id;
    return {
      "aria-invalid": invalido || undefined,
      "aria-describedby": [idAjuda, invalido && idErro].filter(Boolean).join(" ") || undefined,
    };
  }

  return { validacao, anunciarInvalido, limparCampo, atributosDoCampo };
}
