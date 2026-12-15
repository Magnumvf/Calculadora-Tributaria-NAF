# Relatório técnico da Calculadora Web NAF

Universidade Christus · Desenvolvimento de Aplicações com Frameworks Web · NP2 2026.2

## Contextualização

A Calculadora Web NAF apoia o Núcleo de Apoio Contábil e Fiscal da Universidade Christus no atendimento a profissionais autônomos. A ferramenta compara estimativas mensais de tributação para quem atua como Pessoa Física ou Pessoa Jurídica a partir da profissão, da renda e dos custos informados. A aplicação dá continuidade à versão anterior e mantém recursos de consulta, histórico, PDF e contato.

## Descrição do Problema

O edital exige que a aplicação preserve os fluxos existentes, inclua médico e dentista com Fator R e apresente os resultados, a memória de cálculo e um PDF com gráfico, identificação institucional, horário de emissão e aviso de estimativa. As telas devem oferecer navegação multipágina, consulta, reabertura e exclusão de simulações, comparação de até 3 registros, estados de carregamento e erro, funcionamento a partir de 320 px e navegação por teclado. O contraste de texto deve atingir 4,5:1 e a auditoria de acessibilidade deve alcançar pelo menos 90.

A API deve validar e persistir simulações, fornecer profissões e parâmetros tributários, retornar a memória de cálculo e expor a rota de saúde e as operações do histórico previstas no edital. O banco relacional deve ser configurável por variáveis de ambiente, com migrations, carga inicial e documentação de instalação.

## Lista de Atividades

| Integrante | Atividade | Situação verificada no código |
| --- | --- | --- |
| Magnum | Estrutura do repositório, navegação, menu, 404 e estado da simulação | Rotas, menu, 404 e redirecionamento estão implementados. O estado permanece no `App` e é passado por propriedades. A Context API pedida no edital está pendente. |
| Magnum e equipe | Histórico e integração com a API | Listagem, reabertura do comparativo e exportação CSV estão disponíveis. Exclusão e comparação de até 3 simulações estão pendentes. |
| Lais | Fator R para médico e dentista | A API calcula a razão com os valores mensais informados, grava o anexo e a alíquota e retorna o resultado. A interface mostra o campo de folha e o enquadramento. A fonte usa uma lista fixa de profissões. |
| Laura | Gráfico, PDF e exportação do histórico | A interface exibe o gráfico PF × PJ e oferece PDF e CSV. O PDF usa os dados registrados e detalhes que a interface consegue apresentar. A conferência de download e paginação da revisão está pendente. |
| Ana Luiza | Responsividade, acessibilidade, FAQ e Sobre | Foram revisados os controles por teclado, os campos, o Fator R, a recuperação de senha, os avisos, o comparativo e o histórico. FAQ e contato do NAF permanecem nas rotas previstas. Verificado em 13/12/2026 no Chrome em 320 px e 1440 px: nenhuma rolagem horizontal, navegação por teclado com foco visível e menu móvel operável. |
| Ana Luiza | Tema claro e escuro | O seletor registra a preferência no navegador. O comparativo acompanha o tema e o clone usado para a exportação tem cores de papel. Verificado em 13/12/2026 nos 2 temas, em 320 px e 1440 px, com nota 100 no Lighthouse em todas as telas. |
| Ana Luiza | Auditoria Lighthouse e consolidação | Relatório consolidado. Auditoria de 13/12/2026: nota 100 em 64 medições (16 telas, 2 temas, 320 px e 1440 px), sem falhas. [Resultados](../acessibilidade/README.md) |
| Equipe | Teste integrado e apresentação ao vivo | 5 testes do front-end e 5 testes da lógica tributária passaram. A verificação integrada e a apresentação cabem à equipe com o ambiente completo. |

A distribuição de autoria segue a metodologia e o cartão de relatório do quadro DAF Web. A coluna de situação descreve o que foi encontrado no código e o que pôde ser verificado. [Quadro DAF Web](https://trello.com/b/y0ZcgKac/np2-calculadora-web-naf-daf-web) · [Relatório técnico](https://trello.com/c/sG2Y8YsT)

## Proposta de Solução/Implementação

A página da calculadora mantém os dados digitados no estado do `App`. Após a autenticação, envia profissão, faturamento, custos e folha, quando aplicável, para `POST /calculos`. O controlador calcula PF e PJ, persiste o resultado pelo Prisma no PostgreSQL e devolve o registro. O React Router abre o comparativo com esse registro. O histórico consulta `GET /calculos/historico` e reutiliza o resultado salvo na reabertura.

```text
Formulário React → API Express → cálculo no servidor → Prisma → PostgreSQL
                ← simulação salva ← controlador ← registro persistido
Simulação salva → comparativo em HTML → gráfico e exportação em PDF
Histórico → simulação selecionada → comparativo
```

O projeto usa React com componentes funcionais e hooks, React Router, Axios, Vite e Tailwind CSS no front-end. O back-end usa Node.js, Express, Prisma e PostgreSQL. O html2pdf.js gera o PDF no navegador. A configuração Docker Compose reúne os serviços. O tema fica salvo em `localStorage`.

Para a revisão de acessibilidade, os formulários mantêm rótulos associados e regiões de anúncio que recebem erros e confirmações. O menu oferece um atalho para o conteúdo e devolve o foco ao botão quando fechado com Esc. O histórico usa cartões com os mesmos dados nas duas larguras. O PDF e o gráfico têm controles na tela, e os valores do gráfico estão disponíveis como texto.

## Dificuldades e Limitações

- O Lighthouse anterior atribuiu nota 100 a 11 páginas em 03/11/2026 nos 2 temas. Ele deixou sem pontuação o comparativo preenchido e o histórico com registros, e não incluiu a redefinição de senha. O roteiro novo mede esses estados sem reutilizar notas históricas. Na auditoria de 13/12/2026, a API local rodou com um banco em memória no lugar do PostgreSQL, porque o ambiente não tinha acesso aos binários do Prisma; as telas e respostas da API avaliadas são as mesmas. [Notas e roteiro de auditoria](../acessibilidade/README.md)
- O schema persistente contém `User` e `Calculo`. A revisão não encontrou `/health`, a API de profissões e parâmetros, a carga inicial dos modelos de referência, a API de detalhe e exclusão, os parâmetros tributários em banco, nem o tratamento de erros e as validações completos previstos no edital. O cálculo existente usa a relação mensal para o Fator R e não apresenta a implementação do redutor de IRPF e das alíquotas de transição de CBS e IBS exigidos. Alguns detalhes da memória ainda são derivados no front-end. Esses itens precisam de revisão dos responsáveis pelos módulos.
- A aplicação oferece envio de comparativo, contato com o NAF e recuperação por SMTP. Falta validar esses fluxos com uma conta e uma caixa de teste. A geração atual cria um PDF à base de imagens. A página HTML mantém o conteúdo equivalente disponível para leitura e navegação.
- O checklist do Trello menciona 4.4 para o relatório e bônus de até 1,5. O PDF do edital trata o relatório no item 4.3, os opcionais no 2.6 e limita o bônus a 1 ponto. A entrega informada ao grupo para esta revisão é 15/12/2026.

## Conclusão

A revisão local atualizou a camada de interface, consolidou a documentação técnica e preparou uma auditoria que percorre o conteúdo real das telas. Lint e build passam sem erros, os testes automatizados do front-end (5) e do back-end (12) passaram, e a auditoria de acessibilidade obteve nota 100 em todas as 64 medições, acima do mínimo de 90 exigido. Antes da apresentação, a equipe precisa validar o fluxo com banco de teste, conferir o PDF e revisar as lacunas funcionais listadas neste relatório.
