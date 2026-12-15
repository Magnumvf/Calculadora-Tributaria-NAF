import { useEffect, useRef } from "react";
import { BarController, BarElement, CategoryScale, Chart, LinearScale } from "chart.js";

Chart.register(BarController, BarElement, CategoryScale, LinearScale);

const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const cores = ["#2563eb", "#CD371F"];

export default function GraficoComparativo({ impostoPF, impostoPJ, className = "" }) {
  const canvas = useRef(null);
  const validos = [impostoPF, impostoPJ].every((valor) => Number.isFinite(valor) && valor >= 0);

  useEffect(() => {
    if (!validos) return;
    const grafico = new Chart(canvas.current, {
      type: "bar",
      data: {
        labels: ["PF", "PJ"],
        datasets: [{
          data: [impostoPF, impostoPJ],
          backgroundColor: cores,
          borderRadius: 6,
          maxBarThickness: 24,
        }],
      },
      options: {
        indexAxis: "y",
        animation: false,
        maintainAspectRatio: false,
        events: [],
        scales: {
          x: { beginAtZero: true, display: false, max: Math.max(impostoPF, impostoPJ) || 1 },
          y: { grid: { display: false }, ticks: { color: () => getComputedStyle(canvas.current).color, font: { weight: "bold" } } },
        },
      },
    });
    const tema = new MutationObserver(() => grafico.update("none"));
    tema.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => {
      tema.disconnect();
      grafico.destroy();
    };
  }, [validos, impostoPF, impostoPJ]);

  return (
    <section className={`rounded-2xl border border-naf-line bg-naf-surface text-naf-ink p-4 ${className}`} aria-label="Comparativo da carga tributária">
      <h3 className="text-center text-lg font-bold text-naf-ink">Tributos mensais por regime</h3>
      {validos ? (
        <>
          <div className="relative h-24">
            <canvas ref={canvas} aria-hidden="true" />
          </div>
          <dl className="flex flex-wrap justify-between gap-2 text-sm tabular-nums">
            {["Pessoa Física (PF)", "Pessoa Jurídica (PJ)"].map((nome, i) => (
              <div key={nome}>
                <dt>{nome}</dt>
                <dd className="font-bold">{moeda.format(i === 0 ? impostoPF : impostoPJ)}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : <p className="text-center">Dados insuficientes para comparar os tributos.</p>}
    </section>
  );
}
