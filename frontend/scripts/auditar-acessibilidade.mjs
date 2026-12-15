import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as aguardar } from "node:timers/promises";
import { startFlow } from "lighthouse";
import puppeteer from "puppeteer-core";

const [endereco = "http://localhost:4173", pasta = "../docs/acessibilidade"] = process.argv.slice(2);
const base = new URL(endereco);
const { CHROME_PATH, AUDITORIA_EMAIL, AUDITORIA_SENHA } = process.env;
const saida = resolve(pasta);
const rotasPublicas = [
  ["/", "calculadora"],
  ["/inicio", "apresentacao"],
  ["/login", "login"],
  ["/cadastro", "cadastro"],
  ["/RecuperarSenha", "recuperar-senha"],
  ["/redefinir-senha", "link-invalido"],
  ["/faq", "faq"],
  ["/sobre", "sobre"],
  ["/pagina-inexistente", "404"],
];
const rotasProtegidas = [
  ["/Home", "painel"],
  ["/calculo-pf", "calculo-pf"],
  ["/calculo-pj", "calculo-pj"],
];

assert(["localhost", "127.0.0.1", "[::1]"].includes(base.hostname), "Use uma instância local com dados de teste.");
assert(CHROME_PATH, "Informe o caminho do executável do Chrome em CHROME_PATH.");
await mkdir(saida, { recursive: true });

const downloads = await mkdtemp(join(tmpdir(), "naf-auditoria-"));
const resumo = [];
let browser;

async function abrir(page, rota) {
  await page.goto(new URL(rota, base).href, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("main h1");
}

async function verificarTeclado(page, largura) {
  await page.keyboard.press("Tab");
  assert(await page.evaluate(() => (
    document.activeElement.matches(".skip-link") &&
    getComputedStyle(document.activeElement).outlineStyle !== "none"
  )), "O link para pular a navegação deve receber foco visível.");

  await page.keyboard.press("Enter");
  assert(await page.evaluate(() => document.activeElement.id === "conteudo-principal"));
  if (largura === 320) {
    const menu = await page.$("button[aria-controls='menu-principal']");
    await menu.focus();
    await page.keyboard.press("Enter");
    assert.equal(await menu.evaluate((botao) => botao.getAttribute("aria-expanded")), "true");
    await page.keyboard.press("Escape");
    assert.equal(await menu.evaluate((botao) => botao.getAttribute("aria-expanded")), "false");
    assert(await menu.evaluate((botao) => botao === document.activeElement));
  }
}

async function registrar(page, tema, largura, rota, estado, preparar) {
  const linha = { tema, largura, rota, estado };
  try {
    await preparar();
    await page.waitForFunction((esperada) => location.pathname === esperada, {}, rota);
    await page.waitForSelector("main h1");
    await page.waitForFunction(() => [...document.querySelectorAll("main .opacity-0")]
      .every((elemento) => !elemento.checkVisibility({ opacityProperty: false })));
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), tema);
    const larguraDocumento = await page.evaluate(() => Math.max(
      document.body.scrollWidth,
      document.documentElement.scrollWidth,
    ));
    const flow = await startFlow(page, {
      name: `${rota}, ${estado}, ${tema}, ${largura} px`,
      config: { extends: "lighthouse:default", settings: { onlyCategories: ["accessibility"] } },
      flags: { screenEmulation: { disabled: true } },
    });
    await flow.snapshot({ name: estado });
    const { steps } = await flow.createFlowResult();
    const { lhr } = steps[0];
    const pontuacao = lhr.categories.accessibility.score;
    assert(Number.isFinite(pontuacao), "O Lighthouse não retornou uma nota de acessibilidade.");
    const arquivo = `lighthouse-${tema}-${largura}-${estado}.html`;
    await writeFile(join(saida, arquivo), await flow.generateReport());
    Object.assign(linha, {
      pontuacao: Math.round(pontuacao * 100),
      semRolagemHorizontal: larguraDocumento <= largura,
      larguraDocumento,
      arquivo,
      auditoriasComFalha: Object.values(lhr.audits)
        .filter(({ score, scoreDisplayMode }) => scoreDisplayMode === "binary" && score < 1)
        .map(({ id }) => id),
    });
  } catch (erro) {
    linha.falha = erro.message;
  }
  resumo.push(linha);
}

async function autenticar(page) {
  await abrir(page, "/login");
  await page.type("#login-email", AUDITORIA_EMAIL);
  await page.type("#login-password", AUDITORIA_SENHA);
  await page.click("form button[type='submit']");
  await page.waitForFunction(() => location.pathname === "/" && localStorage.getItem("token"));
}

async function baixarPdf(page, pastaDownloads) {
  await page.click("#baixar-pdf");
  const arquivo = join(pastaDownloads, "Comparativo_Tributario_medico.pdf");
  for (let tentativa = 0; tentativa < 60; tentativa += 1) {
    const conteudo = await readFile(arquivo).catch((erro) => {
      if (erro.code === "ENOENT") return null;
      throw erro;
    });
    if (conteudo) {
      assert.equal(conteudo.subarray(0, 5).toString(), "%PDF-");
      assert(conteudo.subarray(-128).includes("%%EOF"));
      return;
    }
    await aguardar(500);
  }
  throw new Error("O download de um PDF válido não foi confirmado.");
}

async function auditarConfiguracao(tema, largura) {
  const pastaDownloads = join(downloads, `${tema}-${largura}`);
  await mkdir(pastaDownloads);
  const context = await browser.createBrowserContext({
    downloadBehavior: { policy: "allow", downloadPath: pastaDownloads },
  });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    await page.setViewport({ width: largura, height: 820 });
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    await abrir(page, "/");
    if (await page.evaluate(() => document.documentElement.dataset.theme) !== tema) {
      if (largura === 320) await page.click("button[aria-controls='menu-principal']");
      await page.click("button[aria-pressed]");
    }
    await page.waitForFunction((esperado) => localStorage.getItem("naf-tema") === esperado, {}, tema);

    await abrir(page, "/comparativo");
    await page.waitForFunction(() => location.pathname === "/");
    await abrir(page, "/");
    try {
      await verificarTeclado(page, largura);
      resumo.push({ tema, largura, rota: "/", estado: "redirecionamento-e-teclado", verificado: true });
    } catch (erro) {
      resumo.push({ tema, largura, rota: "/", estado: "redirecionamento-e-teclado", falha: erro.message });
    }
    for (const [rota, estado] of rotasPublicas) {
      await registrar(page, tema, largura, rota, estado, () => abrir(page, rota));
    }
    await registrar(page, tema, largura, "/redefinir-senha", "formulario-nova-senha", async () => {
      // O token sintético serve apenas para renderizar o formulário e nunca é enviado.
      await abrir(page, `/redefinir-senha#token=${"0".repeat(64)}`);
      await page.waitForSelector("#confirmar-senha");
    });

    const estadosComConta = [
      ...rotasProtegidas,
      ["/", "formulario-fator-r"],
      ["/comparativo", "comparativo-com-resultado"],
      ["/historico", "historico-com-registros"],
    ];
    try {
      assert(AUDITORIA_EMAIL && AUDITORIA_SENHA, "Informe as credenciais de uma conta de teste local.");
      await autenticar(page);
    } catch (erro) {
      for (const [rota, estado] of estadosComConta) {
        resumo.push({ tema, largura, rota, estado, falha: erro.message });
      }
      return;
    }

    for (const [rota, estado] of rotasProtegidas) {
      await registrar(page, tema, largura, rota, estado, () => abrir(page, rota));
    }
    await registrar(page, tema, largura, "/", "formulario-fator-r", async () => {
      await abrir(page, "/");
      await page.select("#profissao", "medico");
      await page.waitForSelector("#folha", { visible: true });
      await page.type("#renda", "8000");
      await page.type("#custos", "1000");
      await page.click("form button[type='submit']");
      await page.waitForFunction(() => document.querySelector("#folha")?.getAttribute("aria-invalid") === "true");
      await page.type("#folha", "2500");
    });
    await registrar(page, tema, largura, "/comparativo", "comparativo-com-resultado", async () => {
      await page.click("form button[type='submit']");
      await page.waitForSelector("#resultado-comparativo");
      await page.click("button[aria-controls='formulario-email-comparativo']");
      await page.waitForSelector("#comparativo-email", { visible: true });
    });

    try {
      await baixarPdf(page, pastaDownloads);
      resumo.push({ tema, largura, rota: "/comparativo", estado: "download-pdf", verificado: true });
    } catch (erro) {
      resumo.push({ tema, largura, rota: "/comparativo", estado: "download-pdf", falha: erro.message });
    }
    await registrar(page, tema, largura, "/historico", "historico-com-registros", async () => {
      await abrir(page, "/historico");
      await page.waitForSelector("main li h2");
    });
    const abrirComparativo = await page.$("main li button");
    await abrirComparativo?.click();
    await page.waitForSelector("#resultado-comparativo");
    resumo.push({ tema, largura, rota: "/historico", estado: "reabrir-simulacao", verificado: true });
  } finally {
    await context.close();
  }
}

try {
  browser = await puppeteer.launch({ executablePath: CHROME_PATH, headless: true });
  for (const tema of ["claro", "escuro"]) {
    for (const largura of [320, 1440]) {
      try {
        await auditarConfiguracao(tema, largura);
      } catch (erro) {
        resumo.push({ tema, largura, estado: "fluxo-qa", falha: erro.message });
      }
    }
  }
} finally {
  try {
    await browser?.close();
  } finally {
    await rm(downloads, { recursive: true, force: true });
    await writeFile(join(saida, "resumo.json"), JSON.stringify(resumo, null, 2) + "\n");
  }
}

console.table(resumo.map(({ auditoriasComFalha, ...linha }) => ({
  ...linha,
  auditoriasComFalha: auditoriasComFalha?.join(", "),
})));
if (resumo.some(({ falha, pontuacao, semRolagemHorizontal }) =>
  falha || pontuacao < 90 || semRolagemHorizontal === false)) process.exitCode = 1;
