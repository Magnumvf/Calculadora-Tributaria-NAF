# Acessibilidade e responsividade

## Entrega de 13/12/2026

Auditoria executada em 13/12/2026 com o Lighthouse 13 (categoria Acessibilidade) e o Chrome em modo headless, sobre o build de produção do front-end e a API local com uma conta de teste. Foram medidas 64 telas: 16 estados em 2 temas (claro e escuro) e 2 larguras (320 px e 1440 px).

**Resultado: nota 100 em todas as 64 medições, nenhuma auditoria com falha e nenhuma rolagem horizontal em 320 px.** Os fluxos verificados pelo roteiro também passaram nas 4 configurações: download pdf, reabrir simulacao, redirecionamento e teclado.

| Rota | Estado | Claro 320 px | Claro 1440 px | Escuro 320 px | Escuro 1440 px | Rolagem horizontal |
| --- | --- | :---: | :---: | :---: | :---: | :---: |
| `/` | calculadora | 100 | 100 | 100 | 100 | Nenhuma |
| `/inicio` | apresentacao | 100 | 100 | 100 | 100 | Nenhuma |
| `/login` | login | 100 | 100 | 100 | 100 | Nenhuma |
| `/cadastro` | cadastro | 100 | 100 | 100 | 100 | Nenhuma |
| `/RecuperarSenha` | recuperar senha | 100 | 100 | 100 | 100 | Nenhuma |
| `/redefinir-senha` | link invalido | 100 | 100 | 100 | 100 | Nenhuma |
| `/faq` | faq | 100 | 100 | 100 | 100 | Nenhuma |
| `/sobre` | sobre | 100 | 100 | 100 | 100 | Nenhuma |
| `/pagina-inexistente` | 404 | 100 | 100 | 100 | 100 | Nenhuma |
| `/redefinir-senha` | formulario nova senha | 100 | 100 | 100 | 100 | Nenhuma |
| `/Home` | painel | 100 | 100 | 100 | 100 | Nenhuma |
| `/calculo-pf` | calculo pf | 100 | 100 | 100 | 100 | Nenhuma |
| `/calculo-pj` | calculo pj | 100 | 100 | 100 | 100 | Nenhuma |
| `/` | formulario fator r | 100 | 100 | 100 | 100 | Nenhuma |
| `/comparativo` | comparativo com resultado | 100 | 100 | 100 | 100 | Nenhuma |
| `/historico` | historico com registros | 100 | 100 | 100 | 100 | Nenhuma |

As 64 notas, larguras e falhas estão em `resumo.json`. Os relatórios HTML completos do Lighthouse das 16 telas no tema claro em 320 px (a configuração mais exigente para celular) estão em `lighthouse/2026-12-13/`; os das demais configurações foram omitidos do repositório pelo tamanho e podem ser gerados de novo com o roteiro abaixo.

Observação: nesta execução a API rodou com um banco em memória no lugar do PostgreSQL, porque o ambiente da auditoria não tinha acesso aos binários do Prisma. As telas, os formulários e as respostas da API são os mesmos; só o armazenamento foi substituído.

## Como executar

Inicie a aplicação e o banco seguindo o README da raiz. Crie uma conta dedicada no ambiente local e use apenas dados de teste. A auditoria entra nessa conta, grava uma simulação por configuração de tema e largura e verifica se é possível reabri-la pelo histórico. O front-end compilado precisa apontar para a API local.

Em um terminal, na pasta `frontend/`:

```bash
npm ci
npm run lint
npm run build
npm run preview -- --port 4173
```

Em outro terminal, também em `frontend/`, instale as ferramentas sem alterar o manifesto e execute com as variáveis `AUDITORIA_EMAIL` e `AUDITORIA_SENHA` já exportadas com os dados da conta local:

```bash
npm install --no-save --package-lock=false lighthouse puppeteer-core
CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  node scripts/auditar-acessibilidade.mjs http://localhost:4173 ../docs/acessibilidade
```

No Linux, preencha `CHROME_PATH` com o caminho do Chrome instalado. O script gera um HTML por tela e configuração e grava as notas, larguras e falhas em `resumo.json`. Uma nota abaixo de 90, rolagem horizontal ou falha de fluxo produz código de saída diferente de zero. Um download de teste é validado pelo cabeçalho e pelo fim do arquivo PDF. O PDF de teste é temporário.

Faça também um percurso manual só com teclado em 320 px e no desktop, com os 2 temas. Confirme o foco nos controles, os anúncios de erros com leitor de tela, o contato do NAF, a recuperação por e-mail com SMTP de teste e a abertura do PDF para revisar a paginação. O método de captura usado pelo PDF gera páginas de imagem. O gráfico e os dados da memória também permanecem disponíveis como texto e tabelas na página.

## Evidências anteriores

Em 03/11/2026, 11 páginas registraram nota 100 nos 2 temas. A redefinição de senha não entrou naquela lista. O comparativo com resultado e o histórico com registros também ficaram sem nota. Os HTMLs de novembro continuam em `lighthouse/`, e os arquivos `resumo-tema-claro.json` e `resumo-tema-escuro.json` documentam a cobertura daquela execução. [Auditoria de 03/11/2026](./auditoria-m4.md)
