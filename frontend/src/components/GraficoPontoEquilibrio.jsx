import { useEffect, useMemo, useRef } from "react";
import {
  CategoryScale,
  Chart,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
} from "chart.js";
import { impostoPessoaFisica, pontoEquilibrio } from "../utils/pontoEquilibrio";

Chart.register(LineController, LineElement, PointElement, LinearScale, CategoryScale, Tooltip, Legend);

const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const CORES = { pf: "#2563eb", pj: "#CD371F", equilibrio: "#0c1825" };

function mensagem({ status, equilibrioRenda, rendaMin, rendaMax }) {
  switch (status) {
    case "cruza":
      return `A Pessoa Jurídica passa a ser mais vantajosa a partir de aproximadamente ${moeda.format(equilibrioRenda)} de renda mensal.`;
    case "pj_sempre":
      return `Na faixa analisada (${moeda.format(rendaMin)} a ${moeda.format(rendaMax)}), a Pessoa Jurídica é sempre mais vantajosa.`;
    case "pf_sempre":
      return `Na faixa analisada (${moeda.format(rendaMin)} a ${moeda.format(rendaMax)}), a Pessoa Física é sempre mais vantajosa.`;
    default:
      return "Na faixa analisada, a vantagem alterna conforme o enquadramento tributário, sem um único ponto de virada.";
  }
}

export default function GraficoPontoEquilibrio({ calculo, className = "" }) {
  const canvas = useRef(null);
  const analise = useMemo(() => (calculo ? pontoEquilibrio(calculo) : null), [calculo]);
  const valido = Boolean(analise && analise.pontos.length > 1);

  useEffect(() => {
    if (!valido) return;
    const corTexto = () => getComputedStyle(canvas.current).color;
    const dadosPf = analise.pontos.map((p) => ({ x: p.renda, y: p.pf }));
    const dadosPj = analise.pontos.map((p) => ({ x: p.renda, y: p.pj }));

    const datasets = [
      { label: "Tributo PF", data: dadosPf, borderColor: CORES.pf, backgroundColor: CORES.pf, borderWidth: 2, pointRadius: 0, tension: 0.2 },
      { label: "Tributo PJ", data: dadosPj, borderColor: CORES.pj, backgroundColor: CORES.pj, borderWidth: 2, pointRadius: 0, tension: 0.2 },
    ];

    if (analise.status === "cruza" && Number.isFinite(analise.equilibrioRenda)) {
      const yEquilibrio = impostoPessoaFisica(analise.equilibrioRenda, Number(calculo.custos) || 0);
      datasets.push({
        label: "Ponto de equilíbrio",
        data: [{ x: analise.equilibrioRenda, y: yEquilibrio }],
        borderColor: CORES.equilibrio,
        backgroundColor: CORES.equilibrio,
        showLine: false,
        pointRadius: 6,
        pointHoverRadius: 7,
        pointStyle: "rectRot",
      });
    }

    const grafico = new Chart(canvas.current, {
      type: "line",
      data: { datasets },
      options: {
        animation: false,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        scales: {
          x: {
            type: "linear",
            title: { display: true, text: "Renda mensal", color: corTexto },
            ticks: { color: corTexto, callback: (v) => `R$ ${Math.round(v / 1000)}k` },
            grid: { display: false },
          },
          y: {
            beginAtZero: true,
            title: { display: true, text: "Tributo mensal", color: corTexto },
            ticks: { color: corTexto, callback: (v) => moeda.format(v) },
            grid: { color: "rgba(148, 163, 184, 0.25)" },
          },
        },
        plugins: {
          legend: { labels: { color: corTexto, usePointStyle: true } },
          tooltip: {
            callbacks: {
              title: (itens) => `Renda: ${moeda.format(itens[0].parsed.x)}`,
              label: (item) => `${item.dataset.label}: ${moeda.format(item.parsed.y)}`,
            },
          },
        },
      },
    });

    const tema = new MutationObserver(() => grafico.update("none"));
    tema.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => {
      tema.disconnect();
      grafico.destroy();
    };
  }, [valido, analise, calculo]);

  return (
    <section className={`rounded-2xl border border-naf-line bg-naf-surface text-naf-ink p-4 ${className}`} aria-label="Ponto de equilíbrio entre Pessoa Física e Pessoa Jurídica">
      <h3 className="text-center text-lg font-bold text-naf-ink">Ponto de equilíbrio PF × PJ</h3>
      <p className="mb-3 text-center text-sm text-naf-body">Faixa de renda em que a Pessoa Jurídica passa a ser mais vantajosa.</p>
      {valido ? (
        <>
          <div className="relative h-64">
            <canvas ref={canvas} aria-hidden="true" />
          </div>
          <p className="mt-3 text-center text-sm font-medium text-naf-ink" aria-live="polite">
            {mensagem(analise)}
          </p>
        </>
      ) : (
        <p className="text-center">Dados insuficientes para calcular o ponto de equilíbrio.</p>
      )}
    </section>
  );
}
