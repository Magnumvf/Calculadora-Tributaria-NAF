# 💻 Calculadora Tributária NAF - Backend API

Esta pasta contém o servidor backend (API REST) da Calculadora Tributária, responsável pelas regras de negócio fiscais, autenticação de usuários e persistência de dados.

## 🛠️ Tecnologias e Dependências
* **Runtime & Framework:** Node.js com Express.
* **ORM & Banco de Dados:** Prisma ORM integrado ao PostgreSQL via Docker.
* **Segurança:** BCrypt (criptografia de senhas) e JSON Web Token (JWT para autenticação de sessões).
* **Desenvolvimento:** Nodemon com suporte a *Legacy Watch* para sincronização instantânea em containers.

## 🔑 Funcionalidades e Regras de Negócio Implementadas
* **Autenticação:** Cadastro de usuários com hash seguro e geração de tokens JWT no login.
* **Motor Fiscal (2026):**
  * **Pessoa Física:** Cálculo progressivo do IRPF 2026 deduzindo despesas operacionais escrituradas via Livro Caixa.
  * **Pessoa Jurídica:** Apuração do Simples Nacional considerando Anexo IV (Advocacia) e Anexo III com Fator R ativo (Psicologia/Arquitetura), somado ao recolhimento obrigatório do INSS sobre pró-labore baseado no salário mínimo vigente de 2026 ($R\$\,1.621,00$).
* **Histórico:** Salvamento automático e consulta de simulações tributárias atreladas de forma relacional ao ID do usuário autenticado.

## Simulações

Envie o cabeçalho `Authorization: Bearer <token>` em todas as operações. Cada usuário acessa apenas seus próprios registros.

| Método e caminho | Resultado |
| --- | --- |
| `POST /api/simulacoes` | Cria o cálculo e retorna `201` com `message` e `calculo`. |
| `GET /api/simulacoes` | Lista os cálculos em ordem decrescente de criação. |
| `GET /api/simulacoes/:id` | Retorna o cálculo salvo. |
| `DELETE /api/simulacoes/:id` | Exclui o cálculo e retorna `204` sem corpo. |

Exemplo de corpo para criar uma simulação de medicina:

```json
{"tipoProfissao":"medico","faturamento":10000,"custos":500,"folha":2800}
```

A consulta individual e a exclusão respondem com `404` e `{"error":"Simulação não encontrada."}` para registros inexistentes ou de outra conta. Os caminhos anteriores `POST /calculos` e `GET /calculos/historico` continuam disponíveis.

A resposta do `POST /api/simulacoes` inclui a memória de cálculo (`memoriaCalculo`) com o detalhamento de PF e PJ (faixas, alíquotas, INSS e, quando ativos, redutor do IRPF e transição de CBS/IBS).

## Verificação de saúde

| Método e caminho | Resultado |
| --- | --- |
| `GET /health` | Retorna `200` com `{ "status": "ok", ... }`. Rota pública, usada na apresentação. |

## Consulta de parâmetros tributários

Rotas **públicas** (sem autenticação): o front-end carrega a lista de profissões
e os parâmetros direto do back-end, substituindo as tabelas fixas no código.

| Método e caminho | Resultado |
| --- | --- |
| `GET /api/profissoes` | Lista as profissões com o indicador `usaFatorR`. |
| `GET /api/parametros` | Retorna as faixas, alíquotas e demais parâmetros de PF e PJ do ano vigente (padrão 2026; aceita `?ano=`). |

Exemplo de resposta de `GET /api/profissoes`:

```json
[
  {"slug":"psicologo","nome":"Psicólogo(a)","usaFatorR":false},
  {"slug":"medico","nome":"Médico(a)","usaFatorR":true}
]
```

## Padrão de erros

Todas as respostas de erro seguem o formato `{"error":"mensagem"}`:

- `400` — dados inválidos: renda menor ou igual a zero ou superior a R$ 15.000,00,
  custos negativos, profissão inexistente ou ausência da folha quando a profissão
  exige Fator R.
- `404` — recurso inexistente (rota ou registro não encontrado).
- `500` — erros não previstos, tratados por um middleware único
  (`src/middlewares/erro.js`).

## Modelos de dados (Prisma)

Além de `User`, o `schema.prisma` define os modelos exigidos no edital:

- **`Profissao`** — profissões disponíveis (`slug`, `nome`, `usaFatorR`, anexo e
  alíquota padrão).
- **`ParametroTributario`** — parâmetros versionados por ano (IRPF, Simples, INSS,
  Fator R e as regras de 2025: redutor do IRPF e transição de CBS/IBS).
- **`Simulacao`** — simulação persistida, com entrada, totais e memória de cálculo.

> As regras de 2025 (redutor do IRPF — Lei 15.270/2025 — e transição de CBS/IBS —
> LC 214/2025) já estão estruturadas e parametrizadas. Os valores no seed estão
> zerados aguardando os números oficiais do ANEXO I (Diretivas de Cálculo); ao
> preenchê-los, as regras passam a ser aplicadas automaticamente, sem mexer no código.

## 🚀 Execução Local (Desenvolvimento Isolado)
Se houver a necessidade de rodar o servidor Express isoladamente fora do Docker local:

### Passo a Passo
1. Certifique-se de estar na pasta correta:
```bash
cd backend
```
2. Instale as dependências locais:
  ```bash
  npm install
  ```
3. Configure a variável de ambiente criando um arquivo .env com a sua string de conexão para um banco PostgreSQL local:
  ```bash
  DATABASE_URL="postgresql://usuario:senha@localhost:5432/nome_banco?schema=public"
  ```
4. Execute as migrações do banco com o Prisma:
  ```bash
  npx prisma migrate dev
  ```
5. Popule os dados iniciais (profissões e parâmetros de 2026):
  ```bash
  npx prisma db seed
  ```
6. Inicie o servidor em modo de desenvolvimento:
  ```bash
  npm run dev
  ```


## Envio de e-mail

O envio anterior do comparativo apenas exibia uma mensagem no frontend, e o
contato chamava `/send-email`, que não existia no backend. Agora as rotas
`POST /emails/comparativo` e `POST /emails/naf` fazem envio por SMTP com
[Nodemailer](https://nodemailer.com/smtp). Ambas exigem autenticação.

Configure no `.env` da raiz (repassado ao backend pelo Compose):

```env
SMTP_HOST=
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASS=
SMTP_FROM=
NAF_EMAIL=
```

Use os dados do serviço de envio escolhido pela equipe. Para TLS direto na porta
465, use `SMTP_SECURE=true`; na porta 587, use `false` (STARTTLS). `SMTP_FROM` é o
remetente autorizado no serviço, e `NAF_EMAIL` é o endereço de destino confirmado
pela equipe. Não há destinatário real predefinido. Sem configuração, a API
retorna erro 503 e não declara sucesso.

O comparativo recebe `{ email, calculoId }`, consulta a simulação do usuário
logado e envia o resumo salvo no banco. O contato recebe `{ nome, email,
mensagem }`, envia ao destinatário fixo `NAF_EMAIL` e define o e-mail do usuário
como endereço de resposta. Sucesso indica aceite pelo servidor SMTP, não uma
garantia de entrega na caixa de entrada.

Para iniciar ou atualizar o ambiente Docker, execute na raiz:

```bash
docker compose up --build
```

Frontend e backend executam `npm ci` antes de iniciar, atualizando inclusive
volumes de dependências reutilizados. Isso requer acesso ao registro npm e pode
demorar um pouco em cada inicialização. Não é necessário apagar volumes nem
instalar dependências manualmente. O volume do PostgreSQL é preservado.

## Recuperação de senha

O link “Esqueci minha senha” do login abre `/RecuperarSenha`. O envio reutiliza
as variáveis `SMTP_*` acima (inclusive o remetente autorizado na Brevo).
O destinatário é o e-mail cadastrado do usuário, não `NAF_EMAIL`.
Configure também no `.env` da raiz:

```env
APP_URL=http://localhost:5173
```

Use o endereço do frontend acessível por quem receber o e-mail. Em produção,
use a URL pública HTTPS; localhost só funciona na própria máquina.

Para atualizar uma instalação Docker, rode na raiz:

```bash
docker compose up --build
```

O script de inicialização gera o cliente Prisma e aplica a nova migração sem
apagar usuários ou cálculos.

- `POST /auth/forgot-password`, corpo `{ "email": "usuario@example.com" }`:
  retorna uma mensagem genérica para não revelar contas cadastradas. O envio
  ocorre após a resposta; falhas SMTP aparecem nos logs, sem expor o link.
- O link abre `/redefinir-senha#token=...`, vale por 30 minutos e tem uso único.
  Apenas o hash do token fica no banco. Um novo pedido substitui o link anterior.
- `POST /auth/reset-password`, corpo `{ "token": "...", "password": "..." }`:
  grava a nova senha com bcrypt e invalida as sessões anteriores.
- Senha nova: mínimo de 8 caracteres e máximo de 72 bytes. Há intervalo de
  1 minuto entre envios por conta e limite de 20 tentativas por IP em 15 minutos.
  O limite por IP fica em memória, adequado ao backend de instância única do projeto.

Execute `npm test` na pasta `backend`. Os testes usam banco e SMTP simulados e
cobrem expiração, uso único, concorrência, login com nova senha e invalidação de
sessões. Para validar a entrega real, solicite o link com uma conta cadastrada,
confira a caixa de entrada/spam, troque a senha e faça login novamente.
