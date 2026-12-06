# Decisões técnicas

Registro das decisões tomadas na substituição do backend legado (C# .NET 8) pelo `project-pgr` (NestJS + TypeScript). Cada decisão traz o **contexto**, o que foi **escolhido**, **por quê** e o **custo** assumido.

## Sumário

1. [Diagnóstico do legado](#1-diagnóstico-do-legado)
2. [Stack: NestJS sobre Express](#2-stack-nestjs-sobre-express)
3. [Acesso a dados: `pg` com pool e SQL explícito](#3-acesso-a-dados-pg-com-pool-e-sql-explícito)
4. [Sem cache na primeira versão](#4-sem-cache-na-primeira-versão)
5. [Paridade de contrato com o legado](#5-paridade-de-contrato-com-o-legado)
6. [Tratamento de erros](#6-tratamento-de-erros)
7. [Estratégia de testes](#7-estratégia-de-testes)
8. [Configuração e infraestrutura](#8-configuração-e-infraestrutura)
9. [Convenções do projeto](#9-convenções-do-projeto)
10. [Plano de otimização das próximas rotas](#10-plano-de-otimização-das-próximas-rotas)
11. [Trade-offs e pontos em aberto](#11-trade-offs-e-pontos-em-aberto)
12. [Rota `GET /api/escalonamentos`](#12-rota-get-apiescalonamentos)
13. [Documentação da API (OpenAPI + Scalar)](#13-documentação-da-api-openapi--scalar)
14. [Observabilidade: aplicação preparada](#14-observabilidade-aplicação-preparada)
15. [Rota `GET /api/piaps`](#15-rota-get-apipiaps)
16. [Rota `GET /api/reunioes`](#16-rota-get-apireunioes)
17. [Rota `GET /api/dashboard/:plantaId`](#17-rota-get-apidashboardplantaid)
18. [Rota `GET /api/reunioes/:id/resumo`](#18-rota-get-apireunioesidresumo)
19. [Implantação em VPS](#19-implantação-em-vps)
20. [Página de status em `GET /status`](#20-página-de-status-em-get-status)
21. [Visualizador de respostas em `GET /visualizar`](#21-visualizador-de-respostas-em-get-visualizar)
22. [Stack de observabilidade na VPS](#22-stack-de-observabilidade-na-vps)

---

## 1. Diagnóstico do legado

Medido rodando o legado contra o banco carregado (~424 mil linhas), não apenas lido no código.

| Problema | Onde aparece | Efeito |
|---|---|---|
| **N+1 de consultas** | Cada rota lista entidades e depois consulta filhos item a item | De 20 a 96 consultas SQL por requisição |
| **Uma conexão por consulta** | String de conexão com `Pooling=false` | Custo de handshake/autenticação em toda consulta |
| **Sem índices secundários** | Só existem as chaves primárias | Varredura sequencial (`Seq Scan`) confirmada com `EXPLAIN` |
| **Estado global e lock único** | Contadores compartilhados protegidos por um `lock` | Requisições se serializam sob carga |
| **Erros engolidos** | `catch` que ignora a falha e segue | Resultado parcial sem aviso |
| **SQL por concatenação de string** | Parâmetros montados no texto da consulta | Risco de injeção e plano de execução não reaproveitado |
| **Vazamento de detalhes** | Resposta 500 devolve `ex.Message` | Expõe texto interno do banco/aplicação ao cliente |

A substituição ataca esses pontos de forma incremental, uma rota por vez (seção 10).

## 2. Stack: NestJS sobre Express

**Escolhido:** NestJS 11, TypeScript, plataforma Express.

**Por quê**
- Injeção de dependência e módulos deixam cada rota isolada e testável (o banco é trocado por um dublê em uma linha: `overrideProvider`).
- Filtros de exceção, *guards* e *pipes* são o mecanismo nativo para requisitos transversais, como o tratamento de erros pedido no desafio.
- Estrutura previsível: quem abre o projeto sabe onde está cada coisa.

**Alternativas descartadas**
- *Manter .NET:* o desafio pede um backend novo; refatorar o legado não demonstra a decisão de arquitetura.
- *Fastify puro:* mais rápido em *benchmark* sintético, mas o gargalo medido aqui é o banco (N+1, conexões, índices), não o *framework* HTTP. Trocar de *framework* não resolveria o problema real; e perderíamos a estrutura de módulos e testes.

**Custo:** o Nest adiciona uma camada de abstração sobre o Express. Para esta carga (consultas ao banco dominam o tempo) a diferença é desprezível.

## 3. Acesso a dados: `pg` com pool e SQL explícito

**Escolhido:** driver `pg` com `Pool` (máx. 20 conexões, `connectionTimeoutMillis` 3000 ms), SQL escrito à mão e **sempre parametrizado** (`$1`, `$2`…), encapsulado em `DatabaseService`.

**Por quê**
- **Pool** elimina o custo de abrir conexão por consulta e limita a pressão sobre o Postgres.
- **Timeout de conexão** faz a API falhar rápido (e com mensagem clara) em vez de pendurar a requisição quando o banco está fora.
- **SQL explícito, sem ORM:** o desempenho depende de escrever as consultas certas (`JOIN`, agregação, `ANY($1)`), e um ORM esconderia exatamente o N+1 que queremos eliminar.
- **Parametrização** fecha o risco de injeção e permite reaproveitar plano de execução.
- O `DatabaseService` mantém um contador de consultas (`queriesExecuted`) para o `/health` (contrato do legado) e, para **provar** a redução de consultas por requisição, cada requisição tem seu próprio contador (seção 14).
- O handler `pool.on('error')` evita que uma conexão ociosa derrubada (reinício do banco) encerre o processo por exceção não tratada.

**Custo:** mais SQL escrito à mão. Aceito: são cinco rotas de leitura.

## 4. Sem cache na primeira versão

**Escolhido:** não usar cache na v1.

**Por quê**
- O gargalo é estrutural (N+1, conexão, índice). Cache esconderia o problema, não o resolveria, e a primeira requisição (*cache miss*) continuaria lenta.
- Cache traz invalidação, consistência e mais um componente para operar. Só se justifica depois de medir.
- Com consultas em lote e índices, as rotas devem ficar em poucas consultas rápidas; o ganho marginal de cache fica pequeno.

**Quando reavaliar:** se, após as otimizações, `/api/dashboard/:plantaId` ainda for caro e os dados tolerarem alguns segundos de defasagem, um cache em memória com TTL curto é o próximo passo (medido antes e depois).

## 5. Paridade de contrato com o legado

O novo backend é um **substituto direto**: mesmos caminhos, mesmo formato de resposta, mesmos códigos HTTP. Quem consome não deve notar a troca, só a velocidade.

| Situação | Resposta |
|---|---|
| Método diferente de `GET` (em qualquer rota, existente ou não) | `405` `{"erro":"Método não permitido","metodo_recebido":"POST"}` |
| Rota inexistente | `404` `{"erro":"Rota não encontrada","caminho":"/x"}` (sem *query string*) |
| Parâmetro inválido | `400` `{"erro":"…","valor_recebido":"abc"}` |
| Recurso inexistente | `404` `{"erro":"…"}` |
| Falha interna | `500` |

**Como foi garantido:** as respostas do legado foram capturadas e as do novo backend são comparadas a elas. Para os erros de rota/método, as sete chamadas comparadas (404 com e sem *query string*, 405 em `POST`/`DELETE`/`PUT`, `/health` e `/health/`) retornaram corpo e status idênticos.

**Exceção deliberada:** o legado devolve `ex.Message` no 500. O novo **não** repete isso (seção 6.5), pois isso é uma falha de segurança, não um contrato a preservar.

### `/health`

Executa `SELECT 1` no banco. `200` com `status: "ok"` quando responde; `500` com `status: "erro"`, `banco: "offline"` e o motivo (`detalhe`) quando falha. Mantém `servico: "cr-digital-legado"` por paridade com o legado.

## 6. Tratamento de erros

O desafio exige tratamento de erros consistente com mensagem amigável ao cliente. Implementado como **um filtro global** que captura toda exceção.

### 6.1 Filtro, e não interceptor

**Escolhido:** `AllExceptionsFilter` (`@Catch()`), registrado via `APP_FILTER` no `AppModule`.

**Por quê**
- *Exception filters* são o mecanismo do Nest feito para isso: convertem uma exceção em resposta HTTP.
- *Interceptors* só veem exceções lançadas **dentro** de um handler. O 404 de rota inexistente e o 405 nascem **no roteador**, antes de qualquer interceptor, e ficariam sem tratamento. O filtro captura os dois.
- `@Catch()` sem argumento captura *qualquer coisa* lançada, inclusive valores que não são `Error` (ex.: `throw 'texto'`), então nenhum caminho escapa.
- Registrar via `APP_FILTER` (e não `app.useGlobalFilters` em `main.ts`) faz o filtro valer também nos testes de integração, que sobem o `AppModule` sem passar por `main.ts`.

### 6.2 Lógica pura separada do filtro

A decisão de "que resposta dar para este erro" fica em funções puras, e o filtro só orquestra (mapear, logar, responder).

| Arquivo | Responsabilidade |
|---|---|
| `src/common/errors/error.types.ts` | Contratos de tipo: `RequestInfo`, `MappedError` e a união `ErrorBody` (`ErroPadrao`, `ErroRotaNaoEncontrada`, `ErroMetodoNaoPermitido`, `ErroDeDominio`) |
| `src/common/errors/error-messages.ts` | Títulos e detalhes amigáveis em português por status HTTP |
| `src/common/errors/database-error.ts` | Classifica erros do Postgres/rede (`indisponível`, `timeout`, `parâmetro`) |
| `src/common/errors/error-mapper.ts` | `mapException(exceção, requisição)` → `{status, body}` |
| `src/common/filters/all-exceptions.filter.ts` | Aplica o mapa, registra log e envia a resposta |

**Por quê:** funções puras são triviais de testar exaustivamente (sem subir servidor), o que sustenta a cobertura de 90%.

### 6.3 Tabela de mapeamento

| Origem do erro | Status | Corpo |
|---|---|---|
| `HttpException` com corpo `{erro: "..."}` (erro de domínio) | o do erro | repassado como está (preserva `valor_recebido` etc.) |
| `405`, ou `404` em método diferente de `GET` | `405` | `{erro: "Método não permitido", metodo_recebido}` |
| `404` de rota | `404` | `{erro: "Rota não encontrada", caminho}` |
| Outras `HttpException` (400, 401, 403, 409, 429…) | o do erro | `{erro: <título PT>, detalhe: <texto PT>}`; se houver validação em lista, acrescenta `mensagens: [...]` |
| Objeto com `status`/`statusCode` 400–599 (ex.: corpo grande demais) | o do erro | igual ao item anterior |
| Banco indisponível (`ECONN*`, `ETIMEDOUT`, `ENOTFOUND`, `08*`, `57P0x`, `53300`, conexão encerrada/recusada) | `500` | `{erro: "Banco de dados indisponível", detalhe}` |
| Consulta cancelada por tempo (`57014`) | `500` | `{erro: "Consulta demorou demais", detalhe}` |
| Dado inválido no banco (classe `22*`, ex.: `22P02`) | `400` | `{erro: "Parâmetro inválido", detalhe}` |
| Qualquer outra coisa | `500` | `{erro: "Erro interno", detalhe: <genérico>}` |

Os textos padrão em inglês do Nest (`Bad Request`, `Forbidden`…) nunca chegam ao cliente: sempre são trocados por mensagem em português.

### 6.4 Erros de banco continuam `500` (e não `503`)

Semanticamente, "banco fora do ar" seria `503 Service Unavailable`. Mantive `500` porque o legado responde `500` e o objetivo é **paridade de contrato**. É uma troca consciente, listada na seção 11 como candidata a evolução.

### 6.5 Nada de internals na resposta

- A mensagem real (`password authentication failed for user "pgr_dev"`, texto SQL, nome de tabela) **nunca** vai para o cliente; só a mensagem amigável.
- A causa real é **registrada no log do servidor**, com método, caminho, status e *stack trace*, para quem opera a aplicação diagnosticar.
- Só erros `>= 500` geram log de erro. Um `404` ou `400` é comportamento normal do cliente e entupiria o log.
- O filtro verifica `response.headersSent` e não tenta responder duas vezes se a resposta já começou.

## 7. Estratégia de testes

### 7.1 Unitários (obrigatórios): cobertura ≥ 90%

- `npm run test:cov` falha se qualquer métrica global (*statements*, *branches*, *functions*, *lines*) ficar abaixo de **90%**, definido em `coverageThreshold`. A regra é executável: impede regressão silenciosa.
- **Estado atual:** 100% nas quatro métricas, 933 testes.
- **Excluídos da medição:** `otel-teste.ts` (apoio dos testes), `main.ts` (apenas *bootstrap*) e `*.module.ts` (apenas declaração de dependências, sem lógica). É o critério comum de cobertura; os módulos são exercitados de fato pelos testes de integração, que sobem o `AppModule` real.
- **Dublês:** `pg` é substituído por um *mock*, então os testes de `DatabaseService` verificam as opções do pool, o contador de consultas (inclusive quando falha) e o encerramento do pool, sem precisar de banco.

### 7.2 Integração (recomendados): HTTP real, banco mockado

- `npm run test:e2e` sobe a aplicação Nest completa (módulos, filtro global, roteamento) e faz requisições HTTP com `supertest`.
- **O banco é substituído** (`overrideProvider(DatabaseService)`), então os testes são herméticos: rápidos, determinísticos e **não exigem Docker**.
- Um *controller* usado somente nos testes (`test/support/errors-test.controller.ts`) lança cada tipo de erro, para provar o comportamento fim a fim: 404, 405 em todos os métodos, erros de domínio, validação em lista, 403, erro com status HTTP arbitrário, erro inesperado, valor lançado que não é `Error`, e os três tipos de erro de banco.
- Verificam-se também as garantias de segurança: o corpo **não** contém a mensagem interna e o log do servidor **contém** a causa real.

### 7.3 Dois tipos de teste de integração

- **Banco mockado** (`npm run test:e2e`): valida contrato HTTP, filtros, validação e tratamento de erros. Rápido, determinístico, roda em qualquer máquina e no CI sem Docker.
- **Postgres real** (`npm run test:e2e:db`): valida o que o mock não consegue, que é a **consulta SQL** e a correção dos dados. Só roda com `PGR_DB_INTEGRATION=1` (o script já define) e com o banco carregado; sem isso a suíte é ignorada, para não quebrar quem não tem o banco no ar.

Além da suíte automatizada, o comportamento é conferido **contra o legado em execução**: o legado sobe em outra porta (`PORT=3310`), a nova API em `3311`, e as mesmas requisições são comparadas (seção 12.5).

## 8. Configuração e infraestrutura

- **Variáveis de ambiente opcionais**, com padrões idênticos ao legado: funcionam direto com o `docker-compose.yml` fornecido. Valores vazios ou inválidos (`PORT=abc`) caem no padrão em vez de derrubar a aplicação.
- **Configuração em funções puras** (`loadServerPort`, `loadDatabaseConfig`) que recebem o ambiente por parâmetro: testáveis sem manipular `process.env` global.
- **Docker próprio para a nova API**, no mesmo `docker-compose.yml` do desafio, mas sem acoplar à rede do legado: o serviço `pgr-api` usa a imagem do próprio projeto (multi-stage em `node:22-alpine`, com `HEALTHCHECK`) e o banco `pgr-postgres` fornecido permanece idêntico.
- **Dados de carga não são versionados:** os CSVs gerados (~34 MB) ficam fora do Git (`/sql/dados` no `.gitignore`); o `scripts/carga.sh` e o `gerar-dados.js` os recriam de forma reprodutível.

## 9. Convenções do projeto

- **Português nas mensagens ao cliente**, igual ao legado.
- **Formatação padronizada com Prettier** (`.prettierrc`: aspas simples e vírgula final). `npm run format` aplica o estilo em `src` e `test`.

## 10. Plano de otimização das próximas rotas

| Rota | Problema no legado | Abordagem |
|---|---|---|
| `GET /api/escalonamentos` | N+1 | **Implementada** (seção 12): uma consulta com `LEFT JOIN` |
| `GET /api/piaps` | N+1 aninhado (44 a 49 consultas) | **Implementada** (seção 15): 3 consultas em lote |
| `GET /api/reunioes` | N+1 (61 consultas) | **Implementada** (seção 16): 1 consulta com agregações laterais |
| `GET /api/dashboard/:plantaId` | Dezenas de consultas, estado global | **Implementada** (seção 17): 2 consultas, com leitura lateral das medições |
| `GET /api/reunioes/:id/resumo` | N+1 (27 a 29 consultas) e dependências cruzadas | **Implementada** (seção 18): 1 consulta com agregações JSON aninhadas |

**Transversal:** índices nas colunas de filtro/junção, versionados em `sql/indices.sql` (confirmados com `EXPLAIN ANALYZE` antes e depois; para `/api/escalonamentos` há a medição na seção 12.2), e medição de consultas por requisição (contador por requisição, seção 14) para comprovar a melhora (de 20–96 consultas para um número pequeno e constante).

## 11. Trade-offs e pontos em aberto

| Ponto | Situação |
|---|---|
| Banco fora do ar responde `500` em vez de `503` | Mantido por paridade com o legado; trocar é uma linha em `error-mapper.ts` caso o contrato possa mudar |
| Sem cache | Reavaliar após medir as rotas otimizadas (seção 4) |
| Testes de integração com Postgres real | Já existem para `/api/escalonamentos` (`test:e2e:db`); ainda não rodam no CI, pois exigem o banco carregado |
| Sem autenticação | O legado não tem; fora do escopo do desafio |
| Sem *rate limiting* e *logs* estruturados (JSON) | Não exigidos; seriam o próximo passo para produção |

## 12. Rota `GET /api/escalonamentos`

Lista a trilha de subida hierárquica N1 → N5: cada item traz o escalonamento, o escalonamento anterior da cadeia (`campo_escalonado_id`) e o resumo do PIAP associado.

### 12.1 Contrato mantido

- Query opcional `nivelOrigem` e `nivelDestino`: o valor é aparado e convertido para maiúsculas (`" n3 "` vale `N3`); em branco, o filtro é ignorado; fora de `N1` a `N5` responde `400` com `{"erro":"nivelOrigem inválido"}` (ou `nivelDestino`). A origem é validada antes do destino.
- Parâmetro repetido (`?nivelOrigem=N1&nivelOrigem=N2`) responde `400`, igual ao .NET, que junta os valores com vírgula.
- Ordenação por `id` crescente e limite fixo de 15 itens, como no legado (sem paginação, para manter o contrato).
- `escalonamento_anterior` e `piap_resumo` vêm `null` quando não há encadeamento ou o PIAP não existe.
- `criado_em` no formato `YYYY-MM-DD HH:MM:SS`, formatado no SQL (`to_char`), pois o driver devolveria `Date` e mudaria a serialização.
- `motivo`, `nivel_origem` e `nivel_destino` nulos viram texto vazio (`COALESCE`), como no legado.

### 12.2 Desempenho: de 20 consultas para 1

O legado fazia, por item: uma consulta do PIAP, uma da planta, uma do escalonamento anterior e até três para "rastrear a profundidade" da cadeia, tudo com SQL concatenado: **20 consultas** para 15 itens.

Agora é **uma consulta** com dois `LEFT JOIN` (escalonamento anterior e PIAP), parametrizada (`$1`, `$2`, …). Medido no banco carregado (13.223 escalonamentos, 8.000 PIAPs):

| | Legado | Novo |
|---|---|---|
| Consultas SQL por requisição | 20 | 1 |
| Tempo (requisição a quente) | 65 a 72 ms | cerca de 1 ms |
| Plano de execução | várias leituras por chave | índice da chave primária + `Memoize` no `JOIN` |

#### Índices

**Por que criar índices.** O enunciado não cita índices, mas pede "estruturar consultas ao banco de dados e agregações de forma rápida e escalável" (requisito 3). Índice é uma das ferramentas dessa escalabilidade, e o próprio `sql/schema.sql` entregue é descrito como a definição "inicial" do banco. Nada no enunciado proíbe evoluí-lo.

**O que melhora.** Um índice permite ao Postgres achar as linhas de um filtro direto, sem ler a tabela inteira. O tempo de resposta passa a depender de quantas linhas casam com o filtro, e não do tamanho da tabela.

**Ressalva honesta.** Com os 13 mil escalonamentos entregues, **este índice não muda o resultado de forma perceptível**: a rota já responde em cerca de 1 ms, e quase todo o ganho (de 65–72 ms para 1 ms) vem de trocar 20 consultas por uma. O índice protege contra o crescimento da tabela, como mostra a medição com 3 milhões de linhas abaixo. É uma decisão de escalabilidade, não de correção do cenário atual.

**Cuidados para não interferir na avaliação:**

- O `sql/schema.sql` entregue **não foi alterado**. Os índices ficam em um arquivo separado (`sql/indices.sql`), que pode ser removido sem afetar nada.
- Os índices só adicionam estruturas de apoio. Não mudam tabelas, colunas, dados nem o contrato da API, e o legado continua funcionando igual sobre o mesmo banco.
- A API não depende deles para funcionar. Se o avaliador recriar o banco só com o `schema.sql`, as respostas são as mesmas, apenas sem a proteção contra filtros raros em tabelas grandes.

Para os filtros comuns, a chave primária basta: `ORDER BY id LIMIT 15` percorre a PK e para nos primeiros 15 registros que passam no filtro. O problema aparece quando o filtro **quase não casa com nada** (ex.: `nivelOrigem=N1&nivelDestino=N5`, que não existe nos dados): sem um índice adequado, o Postgres lê a tabela inteira para descobrir que não há resultado.

Foram criados dois índices em `sql/indices.sql`:

| Índice | Atende |
|---|---|
| `idx_escalonamento_origem_destino_id` em `(nivel_origem, nivel_destino, id)` | filtro por origem e destino juntos, e só por origem |
| `idx_escalonamento_destino_id` em `(nivel_destino, id)` | filtro só por destino |

Medido em uma tabela temporária com **3 milhões de linhas** (mesma forma dos dados, descartada ao fim da sessão), em milissegundos:

| Filtro | Sem índice | Com índice |
|---|---|---|
| origem=N1 e destino=N5 (vazio) | 153 | 0,02 |
| origem=N5 (não existe) | 104 | 0,02 |
| destino=N1 (não existe) | 110 | 0,02 |
| origem=N3 e destino=N4 (comum) | 0,05 | 0,03 |
| origem=N3 (comum) | 1,9 | 0,02 |
| destino=N5 (comum) | 0,05 | 0,02 |

Os casos comuns já eram rápidos; o ganho está nos raros, que sem índice crescem de forma linear com o tamanho da tabela.

- **Onde são aplicados:** `scripts/carga.sh` (criar o índice depois do `COPY` é o mais rápido) e `scripts/aplicar-indices.sh`, para um banco já carregado. O script usa `IF NOT EXISTS`, então pode rodar várias vezes.
- **Teste:** a suíte com Postgres real (`npm run test:e2e:db`) confirma que os índices existem e que os filtros sem resultado usam o índice em vez de `Seq Scan`. Foi verificado que o teste falha quando o índice é removido.
- **Nos 13 mil registros reais**, o filtro `N1 → N5` ainda usa a PK (cerca de 1 ms): o planejador trata origem e destino como independentes, mas nos dados cada origem tem um único destino. Foi testada estatística estendida (`CREATE STATISTICS ... dependencies`), que detectou a dependência mas não mudou o plano nesse tamanho, então não foi adotada. Em tabelas grandes, o planejador já escolhe o índice sozinho, como mostra a medição acima.
- **Custo:** os índices ocupam espaço e deixam as escritas um pouco mais caras. Como as rotas são de leitura e o volume de escrita é pequeno, a troca compensa.

### 12.3 O que deliberadamente não foi portado

- **Cálculo de profundidade da cadeia** e **consulta de nome da planta com cache global**: no legado só gravam estado em memória, protegido por lock, e nunca aparecem na resposta. Reproduzi-los só adicionaria consultas e estado global compartilhado.
- **`ex.Message` no 500**: não é repassado (seção 6.5).

### 12.4 Campos `tempo_ms` e `consultas_sql`

Mantidos no corpo por compatibilidade de contrato. `tempo_ms` é o tempo real medido no serviço. `consultas_sql` é o número de consultas que **aquela requisição** executou de fato (hoje, `1`). Antes era uma constante, porque o contador do `DatabaseService` é global ao processo e ficaria errado sob requisições concorrentes. Com o contexto por requisição (seção 14), o valor passou a ser medido, e um teste dispara 8 requisições em paralelo para garantir que cada uma conta só as próprias consultas.

### 12.5 Organização e tipagem

| Arquivo | Responsabilidade |
|---|---|
| `escalonamentos.controller.ts` | Rota e leitura dos parâmetros de query |
| `escalonamentos.service.ts` | Validação, limite, cronometragem e montagem da resposta |
| `escalonamentos.repository.ts` | Único lugar com SQL |
| `escalonamento.mapper.ts` | Linha do banco para item da resposta |
| `filtro-nivel.ts` | Interpretação e validação do filtro de nível |
| `escalonamentos.types.ts` | `EscalonamentoRow` (linha crua), `EscalonamentoItem` (resposta), tipos de nível |
| `escalonamentos.constants.ts` | Limite e contagem de consultas |

- `bigint` do Postgres chega como `string` no `pg` (evita perda de precisão); o mapper converte para número porque os ids ficam muito abaixo de 2^53.
- `NivelHierarquico` é uma união (`'N1' | … | 'N5'`) derivada da lista de níveis, e o filtro é uma união discriminada (`ausente | valido | invalido`): o compilador obriga a tratar os três casos.

### 12.6 Como foi validado

- **Unitários:** 933 testes no projeto, 100% de cobertura.
- **Integração com banco mockado:** contrato, filtros, 400, 405 e erros.
- **Integração com Postgres real:** os 15 itens retornados são idênticos (`toEqual`) à resposta capturada do legado, guardada em `test/fixtures/escalonamentos-legado.json`.
- **Comparação ao vivo com o legado:** 17 requisições (sem filtro, com barra final, cada filtro, combinações, caixa e espaços, valores em branco, valores inválidos, parâmetro repetido, tentativa de injeção de SQL e parâmetro desconhecido) retornaram status e corpo idênticos.

## 13. Documentação da API (OpenAPI + Scalar)

**Escolhido:** o `@nestjs/swagger` (versão 11, compatível com o Nest 11) gera um documento **OpenAPI 3** a partir do código, e o **Scalar** o exibe como interface de documentação. O Swagger UI foi avaliado e substituído pelo Scalar por ser mais legível e ter um cliente de requisições embutido mais completo.

| Endereço | Conteúdo |
|---|---|
| `GET /docs` | Documentação interativa (Scalar): descrição, parâmetros, respostas, exemplos, trechos de código em vários idiomas e botão para executar a requisição |
| `GET /docs-json` | Documento OpenAPI em JSON, para importar no Insomnia/Postman ou gerar clientes |

**Por quê**
- A documentação nasce do próprio código (decoradores nos controllers e nas classes de resposta), então **não fica desatualizada**: quando o contrato muda, o schema muda junto.
- Um teste de integração garante que **toda rota real da aplicação aparece no documento**; criar uma rota nova sem documentá-la quebra o teste.
- Cada rota documenta parâmetros (com os valores aceitos), exemplos reais e **todas as respostas possíveis**: 200, 400, 405 e 500.
- O documento OpenAPI é independente da interface: trocar o visual não exigiu mexer nos controllers.

**Como ficou organizado**
- `src/docs/documentacao.ts`: monta o documento OpenAPI (título, descrição, tags), publica `/docs-json` e registra a página `/docs`. Chamada pelo `main.ts`; fica em uma função própria para ser testável.
- `src/docs/pagina-scalar.ts`: função pura que gera o HTML da página (escapa título e URL), testada isoladamente.
- `src/common/docs/erro.dto.ts`: formatos de erro compartilhados (`ErroSimplesDto`, `ErroPadraoDto`, `ErroMetodoNaoPermitidoDto`, ...).
- Classes de resposta com `@ApiProperty` (`ListagemEscalonamentos`, `EscalonamentoItem`, `HealthOk`, ...). Antes eram `interface`, que some em tempo de execução e não gera schema. Os campos continuam os mesmos, então o restante do código segue tipado igual.
- Campos que podem ser nulos (`piap_resumo`, `escalonamento_anterior`, `campo_escalonado_id`) estão marcados `nullable`.

**Decisões e trade-offs**
- **Sem o adaptador oficial do Scalar para Nest** (`@scalar/nestjs-api-reference`). Ele é um módulo somente ESM: o Jest não consegue carregá-lo nos testes e ele exige Node 22 ou superior, enquanto o projeto aceita Node 20. O modo por CDN do Scalar é apenas um HTML com duas tags `<script>`, então a página é gerada por uma função de poucas linhas, sem dependência extra.
- **O script do Scalar vem de um CDN (jsDelivr), com versão fixa** (`@scalar/api-reference@1.86.2`). Fixar a versão evita que uma atualização do CDN altere a documentação sem aviso. O custo é que **a página `/docs` precisa de internet para renderizar**; a API e o `/docs-json` funcionam normalmente sem ela. Servir o bundle localmente acrescentaria cerca de 55 MB à imagem Docker, por isso não foi feito.
- **Ferramentas promocionais e telemetria desativadas** (`showDeveloperTools: 'never'`, `telemetry: false`). Por padrão, em `localhost`, o Scalar exibe um painel e um modal de divulgação de hospedagem, que não devem aparecer em uma entrega técnica. Foi verificado no navegador, e há teste garantindo essa configuração.
- **A documentação não valida requisições.** Ela descreve o contrato; a validação continua no serviço (`filtro-nivel.ts`). O menu de valores de `nivelOrigem` é só orientação: a API também aceita `n3` ou `" N3 "`, e isso está dito na descrição da rota.
- **`/docs` e `/docs-json` são rotas a mais** em relação ao legado, mas não alteram o contrato das demais: rota inexistente continua `404`, e método diferente de `GET` continua `405` (inclusive em `/docs`). Há testes para isso.
- **Os DTOs duplicam, em parte, os tipos internos.** A linha crua do banco (`EscalonamentoRow`) continua separada do que o cliente recebe (`EscalonamentoItem`), de propósito: o banco pode mudar sem mudar o contrato.
- **Sempre habilitada.** Para este desafio ela faz parte da entrega. Em produção com dados sensíveis, valeria protegê-la ou desligá-la por variável de ambiente.

## 14. Observabilidade: aplicação preparada

**Escopo.** A aplicação emite o que é necessário para observabilidade, de forma neutra em relação a fornecedor, e envia logs, métricas e rastreamento por OTLP quando `OTEL_EXPORTER_OTLP_ENDPOINT` está definido (14.7). Sem essa variável, o SDK não é iniciado: as chamadas de métrica e rastreamento não fazem nada e não custam desempenho, e os logs continuam só na saída padrão.

### 14.1 Por que OpenTelemetry (API) e não uma ferramenta específica

- Instrumentar com a **API do OpenTelemetry** separa *o que* medimos de *para onde* enviamos. O mesmo código alimenta a stack aberta (Grafana) ou o Datadog, trocando apenas a configuração do exportador.
- A dependência é só `@opentelemetry/api` (pequena e estável). O SDK e os exportadores entram depois, no *bootstrap*, sem tocar nas rotas.
- **Custo:** a API foi fixada em `~1.9`, porque os pacotes do SDK usados nos testes ainda exigem versão anterior à 1.10. Quando o ecossistema alinhar, a atualização é uma linha.

### 14.2 O que a aplicação emite

| Sinal | Nome | Para que serve |
|---|---|---|
| Log (JSON) | `requisicao concluida` | Uma linha por requisição: `metodo`, `rota`, `caminho`, `status`, `duracao_ms`, `consultas_sql`, `tempo_banco_ms`, `request_id` |
| Métrica | `pgr.http.request.duration` (ms) | Latência por método, rota e status (p50/p95/p99, taxa de erro) |
| Métrica | `pgr.http.request.db_queries` | Consultas SQL por requisição, por rota: detecta o N+1 voltando |
| Métrica | `pgr.db.query.duration` (ms) | Latência por consulta, identificada pelo nome (`escalonamentos.listar`) |
| Métrica | `pgr.db.query.errors` | Consultas que falharam |
| Métrica | `pgr.db.pool.connections` | Conexões do pool por estado (`total`, `idle`, `waiting`): `waiting > 0` indica pool saturado |
| Span | `GET <rota>` | Um span de servidor por requisição, com método, rota, caminho e status (erro se 5xx); as consultas são filhas dele |
| Span | `db <nome>` | Um span por consulta, com o texto SQL parametrizado, ligado ao `trace_id` do log |

### 14.3 Decisões

- **Request ID em toda requisição.** Vem do cabeçalho `x-request-id` (se for válido: letras, números, `.`, `_`, `-`, até 128 caracteres) ou é gerado (UUID), e volta na resposta. Valor malformado é descartado: evita injeção de quebra de linha no log. Vale também para `404` e `405`.
- **Contexto por requisição (`AsyncLocalStorage`).** Guarda o `request_id` e conta as consultas e o tempo de banco **daquela** requisição, sem passar parâmetros por todas as camadas. É isso que permite o log correlacionado e o `consultas_sql` correto sob concorrência. **Custo:** pequeno, e é o mecanismo padrão do Node para esse fim.
- **Log estruturado em JSON (`pino`)** na saída padrão, com `level` textual, hora ISO, `service`, `request_id` e, havendo rastreamento ativo, `trace_id` e `span_id`. A saída padrão continua disponível em `docker compose logs`; o envio ao Loki é por OTLP (14.7). O nível é controlado por `LOG_LEVEL` (padrão `info`). Os logs do próprio Nest também saem em JSON.
- **Rótulos de baixa cardinalidade.** As métricas usam o **padrão da rota** (`/api/escalonamentos`), nunca a URL real, e o nome da consulta, nunca o SQL com valores. Rotas inexistentes viram `desconhecida`: sem isso, qualquer varredura de URLs criaria uma série de métrica nova por caminho.
- **Sem dados sensíveis.** O log de acesso grava o caminho, **sem** *query string*. O texto SQL do span é o parametrizado (`$1`, `$2`), sem os valores. Um teste garante que um valor de filtro não aparece no log nem no span.
- **Sondas de saúde ficam em `debug`.** O `HEALTHCHECK` do Docker chama `/health` a cada poucos segundos e encheria o log; a sonda bem-sucedida só aparece com `LOG_LEVEL=debug`, mas a **métrica continua registrada**. Falha de `/health` aparece normalmente.
- **`/health` e legado.** O contador global `queriesExecuted` continua existindo, porque o `/health` o devolve (contrato do legado). O contador por requisição é independente.

### 14.4 Padrão para toda rota nova

1. Toda consulta passa o **nome** como terceiro argumento: `database.query(sql, params, 'piaps.listar')`. Sem isso, cai em `sql` e perde-se a granularidade.
2. O nome segue `<recurso>.<operacao>`, curto e fixo.
3. Uma rota **não** loga a si mesma: o log de acesso e as métricas HTTP já vêm do *middleware*.
4. Se a resposta tiver `consultas_sql`, ela vem de `consultasDaRequisicao()`, nunca de constante.
5. Mensagens de log novas usam `Logger` do Nest com o contexto da classe; nada de `console.log`.
6. Não registrar valores de entrada do usuário nem dados de negócio no log.

### 14.5 Como foi testado

- **Unitários:** contexto (inclusive isolamento entre requisições concorrentes), validação do request id, logger (formato, níveis, contexto, `Error`, correlação com `trace_id`), telemetria (span, atributos, erro, métricas) e *middleware*.
- **Integração:** o `AppModule` real com o `pg` simulado e um SDK do OpenTelemetry **em memória**, verificando de ponta a ponta: cabeçalho `x-request-id`, log de acesso, span de banco, métricas HTTP e do pool, 8 requisições em paralelo e ausência de valores sensíveis. Esse teste encontrou, por exemplo, que o Express devolvia o curinga do próprio *middleware* como rota das páginas inexistentes, o que poluiria as métricas.

### 14.6 O que falta

- Coletor, Prometheus, Loki, Tempo e Grafana já estão no compose da VPS, com *dashboard* e alertas (seção 22).
- Endpoint de *readiness* separado do `/health` (o `/health` atual, por contrato do legado, já consulta o banco).

### 14.7 SDK e envio por OTLP

- **Ligado por variável, desligado por padrão.** `OTEL_EXPORTER_OTLP_ENDPOINT` (por exemplo `http://pgr-otel-collector:4318`) liga o SDK; `OTEL_SDK_DISABLED=true` desliga mesmo com o endpoint. Opcionais: `OTEL_SERVICE_NAME` (padrão `pgr-api`), `PGR_AMBIENTE` (padrão `local`) e `OTEL_METRIC_EXPORT_INTERVAL` (padrão 15 s). Testes e desenvolvimento local continuam sem SDK.
- **Iniciado antes do Nest.** A API de métricas do OpenTelemetry não tem *proxy*: um medidor criado antes de registrar o provedor fica sem efeito para sempre. Como a `Telemetria` cria os instrumentos na construção, `main.ts` liga o SDK antes de `NestFactory.create`.
- **Pacotes mínimos, sem instrumentação automática.** Provedores de rastreamento, métricas e logs com exportadores OTLP/HTTP (JSON), propagação W3C (`traceparent`) e contexto por `AsyncLocalStorage`. O span HTTP é criado pelo próprio *middleware* (já existente), não pelos pacotes de instrumentação automática: menos dependências, nada de *monkey patching* e controle sobre a cardinalidade (o nome do span usa o padrão da rota; páginas inexistentes viram `desconhecida`).
- **Rastreio contínuo entre serviços.** Se a requisição chega com `traceparent`, o span HTTP continua aquele rastreio; as consultas viram filhas do span HTTP.
- **Logs por OTLP, sem ler os logs do Docker.** A VPS é compartilhada: coletar os arquivos de log do Docker exigiria montar o diretório de todos os contêineres do servidor, inclusive de outros projetos. Em vez disso, o `pino` escreve em dois destinos: a saída padrão (como antes) e um destino que converte cada linha em registro do OpenTelemetry, com nível, mensagem, atributos e o `trace_id`/`span_id` da linha. É isso que liga log e rastreio no Grafana.
- **Versões.** A API segue em `~1.9`; os pacotes do SDK estão na linha 2.12 e os exportadores na 0.223, a última compatível com essa API (as versões 0.300+ exigem a API 1.10).
- **Encerramento.** No desligamento da aplicação, os provedores descarregam o que está em memória antes de sair (`DesligamentoTelemetria`).
- **Como foi verificado.** Além dos testes unitários (exportadores simulados), a aplicação compilada foi ligada a um receptor OTLP local: chegaram o span `GET /api/piaps` com as três consultas como filhas, o rastreio continuado a partir de um `traceparent` enviado na requisição, as quatro métricas `pgr.*` e os logs com o `traceId`.

## 15. Rota `GET /api/piaps`

### 15.1 Contrato mantido

Medido ao vivo contra o legado, com 32 requisições (filtros válidos, inválidos, combinados e casos de borda): **31 respostas idênticas na primeira rodada** e **a única divergência corrigida em seguida** (ver 15.4). Os campos `tempo_ms` e `consultas_sql` são os únicos que mudam, por serem medições.

- **Filtros opcionais:** `status` e `top3`.
  - `status`: espaços nas pontas são ignorados, minúsculas são aceitas, só `A-Z`, `0-9` e `_` são permitidos. Fora disso, `400` com `{"erro":"Filtro de status inválido"}`. Em branco é ignorado. Parâmetro repetido (`?status=A&status=B`) é `400`, porque o .NET junta os valores com vírgula, que não é permitida.
  - `top3`: `true`, `1` ou `sim` filtram os marcados; `false`, `0` ou `nao` filtram os não marcados. **Qualquer outro valor é ignorado, sem erro** (inclusive `não` com acento e parâmetro repetido), como no legado.
- **Limite e ordem:** 12 itens, por `id` crescente.
- **Item:** o PIAP com `criado_por` (`{id, nome, cargo}` ou `null`), todos os `escalonamentos` e os 5 `comentarios` mais recentes, cada um com o nome do autor.
- **Valores padrão do legado para nulos**, aplicados no SQL com `COALESCE`: textos viram `""`, `planta_id` e `reuniao_id` viram `0`, booleanos viram `false`, datas viram `""`, níveis de escalonamento viram `N1` e `N2`, e o autor de um comentário não encontrado vira `"N/A"`.
- `405` para métodos diferentes de `GET`; `/api/piaps/` (com barra final) também funciona.
- **Não portado:** a mensagem interna do banco no `500` (`detalhe: ex.Message`), o contador global `TotalPiapsProcessados`, a "prioridade calculada" e a trilha em memória. Nenhum deles chegava à resposta.

### 15.2 Desempenho: de 44–49 consultas para 3

O legado fazia, para cada um dos 12 PIAPs, uma consulta do autor, uma de escalonamentos, uma de comentários e uma para o autor de cada comentário, tudo com SQL concatenado: **44 a 49 consultas por requisição** (45 sem filtros).

Agora são **3 consultas fixas**, não importa quantos PIAPs a página traga:

| Consulta | O que faz |
|---|---|
| `piaps.listar` | PIAPs com o autor por `LEFT JOIN`, filtros parametrizados, `ORDER BY id LIMIT 12` |
| `piaps.escalonamentos` | Escalonamentos de todos os PIAPs da página, com `piap_id = ANY($1::bigint[])` |
| `piaps.comentarios` | Os 5 mais recentes de cada PIAP, com o autor, via `unnest` + `LATERAL ... LIMIT 5` e `LEFT JOIN` em `pessoa` |

Sem resultados (por exemplo, `status` que não existe), só a primeira consulta roda, como no legado.

Medido no banco carregado (8.000 PIAPs, 13.223 escalonamentos, 25.000 comentários). Novo: requisição completa pela rede local, mediana de 40 chamadas. Legado: o `tempo_ms` que ele próprio informa, que fica entre 170 e 190 ms nas chamadas repetidas:

| | Legado | Novo, sem índices novos | Novo, com índices |
|---|---|---|---|
| Consultas SQL | 44 a 49 | 3 | 3 |
| `GET /api/piaps` | cerca de 180 ms | 10,4 ms | **2,3 ms** |
| `status=ABERTO&top3=true` | cerca de 180 ms | 11,0 ms | **2,1 ms** |
| `status=INEXISTENTE` | 9 ms | 1,9 ms | **0,9 ms** |

A maior parte do ganho vem de trocar 45 consultas por 3 (de 180 ms para 10 ms); os índices levam de 10 ms para 2 ms.

### 15.3 Índices

Em `sql/indices.sql`, junto com os da seção 12.2:

| Índice | Atende |
|---|---|
| `idx_escalonamento_piap_id` em `(piap_id, id)` | busca dos escalonamentos de vários PIAPs |
| `idx_comentario_entidade_recentes` em `(entidade_tipo, entidade_id, criado_em DESC, id)` | os 5 comentários mais recentes de cada PIAP, já na ordem pedida, sem ordenar |
| `idx_piap_status_maiusculo_id` em `(UPPER(status), id)` | filtro por status |

O índice de status é sobre `UPPER(status)` porque o legado compara em maiúsculas; um índice comum em `status` não seria usado por essa consulta.

Medido em tabelas temporárias **100 vezes maiores** (800 mil PIAPs, 1,3 milhão de escalonamentos, 2,5 milhões de comentários), em milissegundos:

| Consulta | Sem índice | Com índice |
|---|---|---|
| Comentários dos 12 PIAPs | 1.033 | 0,05 |
| Escalonamentos dos 12 PIAPs | 48 | 0,09 |
| Status raro, com `LIMIT 12` | 84 | 0,05 |

Sem o índice, a busca de comentários varre a tabela inteira uma vez por PIAP (12 vezes), o que cresceria de forma linear com o tamanho da tabela.

- **Não foi criado índice em `top3`:** é booleano de baixa seletividade (cerca de 30% das linhas), então a chave primária atende bem.
- **Teste:** a suíte com Postgres real confirma que os índices existem e que as consultas de escalonamentos e comentários não fazem `Seq Scan`. Foi verificado que esses testes falham quando os índices são removidos.
- **Mesma ressalva da seção 12.2:** o `schema.sql` entregue não foi alterado, e a API funciona sem os índices (só mais lenta).

### 15.4 Detalhes de paridade encontrados

- **Empate nos comentários.** O legado ordena por `criado_em DESC`, e em 9 PIAPs existem comentários com exatamente a mesma data. Nesses casos a ordem do legado é indefinida pela especificação do SQL, mas na prática sai por `id` crescente. O novo desempata explicitamente por `id ASC` (e o índice já guarda nessa ordem), para o resultado ser sempre o mesmo. Há teste com os PIAPs reais que têm empate.
- **Maiúsculas do .NET.** Na comparação com o legado ao vivo, a única divergência foi `status=EM_ANALıSE` (com `ı`, i sem ponto): o .NET não converte `ı` em `I` e responde `400`, enquanto o JavaScript converte. Já o `ſ` (s longo) o .NET converte em `S`. A conversão foi escrita para reproduzir exatamente isso (só letras `a-z` e `ſ`), e ambos os casos estão nos testes. É um caso de borda sem uso real, mas custou poucas linhas e deixou a comparação em 100%.

### 15.5 Organização e validação

- `src/piaps/`: `filtro-status.ts` e `filtro-top3.ts` (funções puras), `piaps.repository.ts` (as 3 consultas), `piap.mapper.ts` (agrupa por PIAP e converte ids), `piaps.service.ts`, `piaps.controller.ts` (com a documentação OpenAPI) e os tipos.
- As consultas de escalonamentos e comentários por lista de PIAPs ficaram no repositório de forma reutilizável: `/api/reunioes/:id/resumo` também monta PIAPs com escalonamentos em laço e deve usá-las.
- As 3 consultas rodam em sequência, e não em paralelo: cada requisição usa uma conexão por vez, o que torna o uso do pool previsível sob carga (o pool tem 20 conexões).
- **Testes:** unitários para os filtros, mapper, repositório, service e controller; integração com banco simulado (contrato, 3 consultas nomeadas e seus parâmetros, filtros, `400`, `405`, `500` sem vazamento e banco indisponível); e integração com Postgres real, que compara 19 casos com a resposta capturada do legado (`test/fixtures/piaps-legado.json`), confere a ordem dos empates e o plano de execução.
- `consultas_sql` é medido por requisição (seção 14), e as consultas têm nome (`piaps.listar`, `piaps.escalonamentos`, `piaps.comentarios`) para aparecerem nas métricas e nos *traces*.

## 16. Rota `GET /api/reunioes`

### 16.1 Contrato mantido

Medido ao vivo contra o legado, com 43 requisições (filtros válidos, inválidos, combinados, repetidos, em branco e casos de borda): **43 respostas idênticas na primeira rodada**. Os campos `tempo_ms` e `consultas_sql` são os únicos que mudam, por serem medições.

- **Filtros opcionais:** `plantaId`, `nivel` e `turno`.
  - `plantaId`: só dígitos, com espaços nas pontas ignorados (`007` vale `7`). Qualquer outra coisa é `400` com `{"erro":"plantaId inválido","valor_recebido":"<como veio>"}`. Parâmetro repetido (`?plantaId=1&plantaId=2`) é `400` com `valor_recebido` `"1,2"`, porque o .NET junta os valores com vírgula.
  - `nivel`: `N1` a `N5`, com espaços ignorados e minúsculas aceitas. Fora disso, `400` com `{"erro":"nivel inválido","valores_aceitos":["N1",…,"N5"]}`.
  - `plantaId` é validado antes de `nivel`.
  - `turno`: filtra pela hora de `inicio`. `A` ou `MANHA` (06h às 14h), `B` ou `TARDE` (14h às 22h), `C` ou `NOITE` (22h às 06h). **Qualquer outro valor é ignorado, sem erro**, como no legado. O `turno` não aparece no README do enunciado, mas existe no código do legado e foi mantido.
  - Filtros em branco são ignorados.
- **Limite e ordem:** 12 itens, por `id` crescente.
- **Item:** dados da reunião, `planta_nome` (`"<nome> (<código>)"`, ou `"Unidade #<id>"` se a planta não existir), `total_participantes`, `total_presentes`, `total_piaps` e `total_planos_abertos`. Um plano conta como aberto quando não está concluído e o status não é `CONCLUIDO` nem `CANCELADO`.
- **Valores padrão do legado para nulos**, aplicados no SQL com `COALESCE`: `nivel` vira `N1`, `status` vira `ABERTA`, textos e datas viram `""`, números viram `0`.
- `405` para métodos diferentes de `GET`; `/api/reunioes/` (com barra final) também funciona.
- **Não portado:** a mensagem interna do banco no `500`, o cálculo de `statusTempo` (`NO_PRAZO`, `ESTOURO_CRITICO`…), a soma dos tempos dos pilares, o total de líderes presentes e os contadores e caches globais em memória. Nenhum deles chegava à resposta; eram só estado interno protegido por *lock*. Deixar de calculá-los também elimina as consultas de pilares e de papéis.

### 16.2 Desempenho: de 61 consultas para 1

O legado fazia, para cada uma das 12 reuniões, uma consulta da planta, uma de presença, uma de PIAPs, uma de planos de ação e uma de pilares, tudo com SQL concatenado: **61 consultas por requisição** (1 + 12 × 5).

Agora é **uma única consulta** (`reunioes.listar`): a página de 12 reuniões é recortada primeiro (`ORDER BY id LIMIT 12`, com os filtros parametrizados) e só então recebe a planta por `LEFT JOIN` e as três contagens por `LEFT JOIN LATERAL` com `count(*) FILTER`. Assim cada tabela filha é lida só para as 12 reuniões da página, e não inteira.

Medido no banco carregado (20.000 reuniões, 80.000 presenças, 8.000 PIAPs, 18.000 planos de ação). Mediana de 40 chamadas pela rede local, ambos contra o mesmo banco:

| Chamada | Legado | Novo |
|---|---|---|
| Consultas SQL | 61 | **1** |
| `GET /api/reunioes` | 181 ms | **1,0 ms** |
| `?plantaId=7` | 181 ms | **1,0 ms** |
| `?nivel=N5&turno=C` | 182 ms | **1,0 ms** |
| `?plantaId=9999` (sem resultado) | 3,3 ms | **0,8 ms** |

Sob carga (`autocannon`, 6 s, container local, 0 erros): 4.871 req/s com 10 conexões (p99 4 ms), 4.762 req/s com 50 (p99 14 ms) e 4.554 req/s com 200 (p99 63 ms).

### 16.3 Índices

Em `sql/indices.sql`, junto com os das seções 12.2 e 15.3:

| Índice | Atende |
|---|---|
| `idx_piap_reuniao_id` em `(reuniao_id)` | contagem de PIAPs de cada reunião |
| `idx_plano_acao_reuniao_id` em `(reuniao_id) INCLUDE (concluido, status)` | planos de cada reunião, lidos só no índice (*index-only scan*), sem ir à tabela |
| `idx_reuniao_planta_nivel_id` em `(planta_id, nivel, id)` | filtro por planta e nível, já na ordem de `id` |

`reuniao_usuario` e `reuniao_pilar` já têm chave primária começando por `reuniao_id`, então não precisaram de índice.

Medido com `EXPLAIN ANALYZE` da consulta, no banco carregado:

| Consulta | Sem índices novos | Com índices |
|---|---|---|
| Página sem filtro | 7,0 ms | 0,13 ms |
| `plantaId=7` | 6,7 ms | 0,12 ms |
| `plantaId=1`, `N5`, noite | 7,1 ms | 0,20 ms |
| `plantaId=9999` | 0,86 ms | 0,06 ms |

Sem os índices, a leitura de PIAPs e planos varria a tabela inteira uma vez por reunião (12 varreduras); com eles, cada uma vira uma busca direta.

- **Ressalva honesta:** com 20 mil reuniões, a tabela `reuniao` sozinha já é rápida pela chave primária. O índice `(planta_id, nivel, id)` só passa a ser escolhido pelo planejador quando o filtro é seletivo (planta rara, planta inexistente ou planta com nível). Foi testado também um índice só em `nivel`, mas o planejador nunca o escolheu nesse tamanho, então ele **não foi adotado**.
- **Não foi criado índice para o turno:** o filtro usa `EXTRACT(HOUR FROM inicio)` e, com só três horários distintos no banco, não é seletivo.
- **Teste:** a suíte com Postgres real confirma que os três índices existem e que PIAPs e planos por reunião, e a planta inexistente, não fazem `Seq Scan`.
- **Mesma ressalva da seção 12.2:** o `schema.sql` entregue não foi alterado, e a API funciona sem os índices (só mais lenta).

### 16.4 Detalhes de paridade encontrados

- **`plantaId` maior que o inteiro de 32 bits.** O legado concatena o número no SQL e o Postgres compara sem erro, devolvendo `200` com lista vazia (`?plantaId=99999999999`). Com parâmetro tipado (`$1` como inteiro) o Postgres daria erro de faixa e a API responderia com falha. Para manter o `200` vazio, valores acima de 2.147.483.647 são reconhecidos antes de chegar ao banco e a resposta sai vazia, **sem consulta** (`consultas_sql` é `0`, contra `1` no legado). Há teste unitário, de integração e na comparação com o legado.
- **`turno` com `ı`.** `turno=noıte` (i sem ponto) é ignorado pelo legado, pois o .NET não converte `ı` em `I`. A conversão compartilhada com a seção 15.4 foi movida para `src/common/texto/maiuscula-como-legado.ts` e é usada por `status` (PIAPs) e `turno`.
- **Parâmetro repetido.** Em `plantaId` e `nivel` vira `400` (valor com vírgula). Em `turno` é ignorado, pelo mesmo motivo.

### 16.5 Organização e validação

- `src/reunioes/`: `filtro-planta.ts` e `filtro-turno.ts` (funções puras), `reunioes.repository.ts` (a consulta), `reuniao.mapper.ts`, `reunioes.service.ts`, `reunioes.controller.ts` (com a documentação OpenAPI) e os tipos.
- `src/common/texto/`: `maiuscula-como-legado.ts` e `parametro-texto.ts` (une parâmetros repetidos com vírgula, como o .NET), reaproveitados pelas próximas rotas.
- O filtro de nível reaproveita o de `escalonamentos`, que já aceitava `N1` a `N5` com as mesmas regras.
- **Testes:** unitários para os filtros, mapper, repositório, service e controller; integração com banco simulado (contrato, consulta única e nomeada, filtros, `400`, `405`, `500` sem vazamento e banco indisponível); e integração com Postgres real, que compara 43 casos com a resposta capturada do legado (`test/fixtures/reunioes-legado.json`) e confere os planos de execução.
- `consultas_sql` é medido por requisição (seção 14), e a consulta tem nome (`reunioes.listar`) para aparecer nas métricas e nos *traces*.

## 17. Rota `GET /api/dashboard/:plantaId`

### 17.1 Contrato mantido

Medido ao vivo contra o legado, com 41 requisições (planta válida, inexistente, ids malformados, `dias` válido, inválido e repetido, caminhos atípicos): **41 respostas idênticas**. Só `tempo_ms` e `consultas_sql` mudam, por serem medições. Os dados de borda (valores de override em formatos exóticos, metas ausentes, KPI sem JSON) foram comparados também com linhas temporárias inseridas no banco, depois removidas.

- **`plantaId` no caminho:** só dígitos. Qualquer outra coisa é `400` com `{"erro":"ID de planta inválido"}`; planta que não existe é `404` com `{"erro":"Planta não encontrada"}`. O caminho é lido como o legado lê: barra final vira `400`, `/api/dashboard` sem id é `404` da rota, segmento extra depois do id é aceito e `%31` é decodificado para `1`.
- **`dias`:** janela de 1 a 30; fora disso, inválido ou ausente vale **10**. É a quantidade de snapshots devolvidos (os mais recentes por `periodo`, desempate por `id`). Parâmetro repetido é juntado com vírgula, como no .NET, e portanto cai no padrão.
- **Semáforo:** calculado por indicador a partir do valor e dos limites verde e amarelo da meta. `OEE` é "quanto maior, melhor"; os demais são "quanto menor, melhor".
- **Tendência:** vem do JSON do KPI (`tendencia` ou `trend`) quando existe; sem JSON ou em branco, `ESTAVEL`; quando o campo não é texto, compara o OEE do snapshot com o do snapshot mais antigo seguinte, com tolerância de ±0,5.
- **Valor e meta:** o valor de override é um texto convertido como o `double.TryParse(NumberStyles.Any, InvariantCulture)` do .NET, com nova tentativa trocando vírgulas por ponto. Isso inclui sinal à direita (`5-`), parênteses como negativo (`(3)`), expoente e vírgula como separador de milhar (`"4,49"` vira `449`). `Infinity` e `NaN` não são aceitos.
- **Valores padrão para nulos:** zeros, `Desconhecido`, `%`, `DIA` e `SISTEMA`, como no legado.
- **`405`** para métodos diferentes de `GET`.

### 17.2 Desempenho: de ~96 consultas para 2

O legado, para cada snapshot, consultava as medições do dia, cada indicador e cada meta em separado (96 consultas para 3 snapshots, 270 com `dias=30`).

Agora são **duas consultas**: `dashboard.planta` (a planta) e `dashboard.snapshots`. Esta recorta primeiro os snapshots pedidos (`ORDER BY periodo DESC, id DESC LIMIT $2`) e depois lê, por `LEFT JOIN LATERAL`, no máximo 8 medições por snapshot, o indicador e a meta correspondente, tudo já ordenado. O mapper só agrupa as linhas.

Mediana de chamadas pela rede local, contra o mesmo banco:

| Chamada | Legado | Novo |
|---|---|---|
| `/api/dashboard/1` (10 snapshots) | 374 ms, 96 consultas | **2,8 ms**, 2 consultas |
| `/api/dashboard/2?dias=3` | 134 ms, 33 consultas | **1,9 ms**, 2 consultas |
| `/api/dashboard/2?dias=30` | 1.307 ms, 270 consultas | **3,9 ms**, 2 consultas |
| `/api/dashboard/13` (inexistente) | 4,1 ms | **0,7 ms** |

Sob carga (`autocannon`, 6 s, container local, 0 erros), no caso mais pesado (`dias=30`): 1.158 req/s com 10 conexões (p99 15 ms), 1.198 req/s com 50 (p99 61 ms) e 1.180 req/s com 200 (p99 198 ms). Com o padrão (`dias=10`) e 50 conexões: 2.329 req/s, p99 35 ms.

### 17.3 Índices

Em `sql/indices.sql`:

| Índice | Atende |
|---|---|
| `idx_dashboard_snapshot_planta_periodo_id` em `(planta_id, periodo DESC, id DESC)` | os snapshots mais recentes da planta, já na ordem do `LIMIT` |
| `idx_indicador_valor_planta_periodo_id` em `(planta_id, periodo, id)` | medições do dia do snapshot, em ordem de `id` |
| `idx_meta_indicador_planta_indicador_periodo_id` em `(planta_id, indicador_id, periodo, id)` | meta do indicador na planta e período |

Medido com `EXPLAIN ANALYZE` da consulta de snapshots: **69,7 ms sem os índices, 0,6 ms com eles**. A suíte com Postgres real confirma que os índices existem e que as leituras não fazem `Seq Scan`. Como nas seções anteriores, o `schema.sql` entregue não foi alterado.

### 17.4 Divergências intencionais

- **`plantaId` maior que o inteiro de 32 bits:** o legado devolvia `500` com a mensagem interna do banco. Aqui é `404` "Planta não encontrada", sem consulta.
- **`Infinity` e `NaN` no override:** o legado aceitava `Infinity` e então falhava ao serializar (`500`). Aqui o texto é tratado como inválido e cai no valor padrão.
- **Medições ordenadas por `id`:** o legado lia as medições sem `ORDER BY`, e a ordem dependia do plano do Postgres. Fixar por `id` torna a resposta determinística e coincide com a ordem observada.
- **Não portado:** alertas e contadores globais em memória e a contagem de PIAPs abertos do dia (`ContarPiapsAbertosPlantaNoDia`), que não chegavam à resposta.

### 17.5 Organização e validação

- `src/dashboard/`: `filtro-planta-id.ts` e `filtro-dias.ts` (funções puras), `semaforo.ts`, `tendencia.ts`, `dashboard.repository.ts` (as duas consultas), `dashboard.mapper.ts`, `dashboard.service.ts`, `dashboard.controller.ts` (com a documentação OpenAPI) e os tipos.
- `src/common/texto/numero-como-legado.ts`: conversão numérica compartilhada que emula o .NET.
- **Testes:** unitários para cada módulo; integração com banco simulado (contrato, duas consultas nomeadas, `400`, `404`, `405`, `500` sem vazamento e banco indisponível); e integração com Postgres real, que compara 41 casos com a resposta capturada do legado (`test/fixtures/dashboard-legado.json`) e confere os planos de execução.

## 18. Rota `GET /api/reunioes/:id/resumo`

### 18.1 Contrato mantido

Medido ao vivo contra o legado, com 65 requisições (32 reuniões reais, incluindo as com mais filhos de cada tipo, e 33 casos de caminho e de erro): **65 respostas idênticas**. Só `tempo_ms` e `consultas_sql` mudam. Dados de borda (campos nulos em todas as tabelas, responsável sem cargo, indicador sem cadastro, valores de override em vários formatos, soma de pilares estourando 32 bits) foram comparados também com linhas temporárias inseridas no banco e removidas depois: **idênticos**.

- **Resposta:** `tempo_ms`, `consultas_sql`, `reuniao` (com `planta` ou `null`), `tempo_total_pilares_segundos`, `participantes`, `pilares`, `indicadores`, `planos_acao` (com `dono` e `comentarios`), `piaps` (com `escalonamentos`) e `comentarios`, nessa ordem.
- **Valores padrão do legado para nulos**, aplicados no SQL: nível `N1`, textos `""`, números `0`, papel `PARTICIPANTE`, pessoa `Desconhecido`, pilar `Pilar`, indicador `KPI` com unidade `%`, origem `SISTEMA`, autor de comentário `N/A`. Textos de PIAP e de comentário continuam `null` quando são nulos, como no legado.
- **Indicadores:** `override_valor` é convertido como na seção 17.1 (emulando o `double.TryParse` do .NET); o valor efetivo é o override quando numérico, senão o `real`. **A resposta não traz meta**, apesar de o documento de casos de uso citá-la: o legado não devolve, e o contrato foi mantido.
- **`tempo_total_pilares_segundos`:** soma inteira de 32 bits, que estoura exatamente como no legado (testado com dois pilares de 2 bilhões de segundos).
- **Caminho, como no legado:** casa qualquer caminho que comece em `/api/reunioes/` e termine em `/resumo` ou `/resumo/`; o id é o terceiro segmento (`/api/reunioes/5/x/resumo` vale `5`; `/api/reunioes/resumo` e `/api/reunioes//resumo` são `400`). Só dígitos: qualquer outra coisa é `400` `{"erro":"ID de reunião inválido"}`; reunião inexistente é `404` `{"erro":"Reunião não encontrada"}`. Os demais caminhos sob `/api/reunioes/` são `404` de rota. O .NET decodifica na URL só os caracteres não reservados (`%35` vira `5`, `res%75mo` vira `resumo`), e mantém `%20` e `%2F` codificados; a função `caminhoComoLegado` faz o mesmo.
- **`405`** para métodos diferentes de `GET`.

### 18.2 O semáforo do resumo não é o do dashboard

O legado calcula o semáforo de forma diferente nas duas rotas (comentário no código: "ajuste turno B"). No resumo, para o `OEE`: se o valor é menor que o limite amarelo, é `AMARELO` quando maior ou igual ao verde e `VERMELHO` quando menor; do contrário, `VERDE`. Com os limites cadastrados (verde 85, amarelo 75, ou seja, verde maior que amarelo), isso faz o OEE ser **`VERDE` a partir de 75 e `VERMELHO` abaixo, nunca `AMARELO`**, enquanto o dashboard dá `VERDE` a partir de 85. Os demais indicadores seguem a mesma regra nas duas rotas.

Mantive o comportamento do legado (função `calcularSemaforoDoResumo`, com testes para os dois formatos de limites), porque a decisão é de contrato. **Ponto para decisão do negócio:** se a regra do dashboard for a correta, basta trocar a função, e a suíte contra o legado (fixture) mostra exatamente quais casos mudam.

### 18.3 Desempenho: de 27 a 29 consultas para 1

O legado fazia, por requisição, uma consulta para a reunião, uma para a planta e uma por participante, pilar, indicador (definição e meta), responsável e comentário de cada plano, escalonamentos por PIAP e autor de cada comentário, tudo com SQL concatenado: **27 a 29 consultas por requisição**.

Agora é **uma única consulta** (`resumo.reuniao`): a reunião vem com a planta por `LEFT JOIN` e cada seção como um *array* JSON montado por subconsulta correlacionada (`json_agg` com `ORDER BY`), com comentários dos planos e escalonamentos aninhados dentro do pai. O Node recebe um objeto quase pronto; o mapper só converte o override do indicador, calcula o semáforo e soma os pilares.

| Chamada | Legado | Novo |
|---|---|---|
| Consultas SQL | 27 a 29 | **1** |
| `/api/reunioes/5/resumo` | 103 ms | **2,8 ms** |
| `/api/reunioes/2330/resumo` | 121 ms | **3,5 ms** |
| `/api/reunioes/11233/resumo` | 111 ms | **2,7 ms** |
| reunião inexistente | 5,8 ms | **2,1 ms** |

Sob carga (`autocannon`, 6 s, container local, 0 erros), na reunião 2330: 2.335 req/s com 10 conexões (p99 8 ms), 2.250 req/s com 50 (p99 42 ms) e 2.190 req/s com 200 (p99 125 ms).

**Por que uma consulta e não várias.** A primeira versão tinha 9 consultas, as 8 de detalhe em paralelo (`Promise.all`) depois da busca da reunião. Funcionava e tinha latência parecida, mas o servidor Node é limitado pelo número de consultas por segundo, e a vazão ficou em 1.180 a 1.350 req/s. Com uma consulta a vazão subiu para cerca de 2.250 req/s (+75%), sem ocupar até 8 conexões do pool por requisição. Ganho adicional: todas as seções saem do mesmo *snapshot* do banco, sem risco de uma seção refletir uma gravação que a outra ainda não viu.

**Custo conhecido.** Nesse volume o planejamento da consulta (0,9 ms) pesa tanto quanto a execução (0,8 ms). O próximo ganho possível é usar instruções preparadas nomeadas no `DatabaseService`, para o Postgres reaproveitar o plano; fica como evolução geral, pois afetaria todas as rotas e precisa ser medido com o pool em uso.

### 18.4 Índices

Em `sql/indices.sql` entrou um índice novo; os demais já existiam (seções 12.2, 15.3 e 16.3):

| Índice | Atende |
|---|---|
| `idx_indicador_valor_reuniao_id` em `(reuniao_id, id)` (novo) | indicadores da reunião, em ordem de `id`, lidos só no índice |
| `idx_plano_acao_reuniao_id` | planos de ação da reunião |
| `idx_piap_reuniao_id` | PIAPs da reunião |
| `idx_escalonamento_piap_id` | escalonamentos de cada PIAP |
| `idx_comentario_entidade_recentes` | comentários da reunião e de cada plano |

Medido com `EXPLAIN ANALYZE`: a busca dos indicadores de uma reunião passa de **7,1 ms (varredura de 64 mil linhas) para 0,07 ms**. `reuniao_usuario` e `reuniao_pilar` têm chave primária começando por `reuniao_id`; `pessoa`, `pilar`, `indicador` e `planta` são lidas pela chave primária ou, por serem minúsculas, por varredura barata. A suíte com Postgres real confirma que os cinco índices existem e que as consultas de apoio não fazem `Seq Scan`.

### 18.5 Ordem dos itens: decisão explícita

O legado lê cada lista **sem `ORDER BY`**, então a ordem dependia do plano do Postgres. Descoberta durante a validação: nos comentários, o legado devolvia ordem diferente conforme existisse ou não o índice `idx_comentario_entidade_recentes` (com o índice, saía por data decrescente; sem ele, na ordem física, que é a de `id`). A comparação com o legado foi feita **sem esse índice**, ou seja, no banco como foi entregue, e a ordem física coincide com `id` crescente.

A nova rota ordena sempre de forma explícita e estável, independente de índices: participantes por `pessoa_id`, pilares por `pilar_id` e o resto por `id`. É a mesma ordem do banco entregue, e agora não muda se um índice for criado.

### 18.6 Correções transversais encontradas nesta etapa

- **Maiúsculas e minúsculas nas rotas.** O legado compara o caminho de forma exata: `/API/PIAPS` ou `/Health` são `404`. O Express é insensível a maiúsculas por padrão e respondia `200`, divergindo em **todas** as rotas. Passei a criar o servidor com `case sensitive routing` (`src/common/roteamento.ts`, usado no `main.ts` e nos testes de integração), com teste de `404` para quatro variações. Isso exigiu declarar `express` como dependência direta no `package.json` (já estava instalado como dependência do Nest, na mesma versão do lockfile).
- **Decodificação do id no dashboard.** A seção 17 decodificava qualquer escape no segmento do id, de modo que `/api/dashboard/%202` (espaço antes do 2) respondia `200`. O legado só decodifica caracteres não reservados e responde `400`. Corrigido com a mesma função `caminhoComoLegado`, e cinco casos novos entraram na comparação com o legado (`dashboard-legado.json`).
- **Escapes `%` malformados (hotfix).** `/api/reunioes/%ZZ/resumo` e `/api/dashboard/%ZZ` respondiam um `400` genérico ("Requisição inválida"), porque o Express recusa o escape antes de chegar à rota; o legado responde o `400` do domínio (`ID de reunião inválido`, `ID de planta inválido`). Em rota inexistente (`/api/%ZZ`) o Express também dava `400`, e o legado dá `404`. Um middleware (`protegerCaminhoDaRequisicao`, em `src/common/roteamento.ts`) reescreve, só no caminho e nunca na query, o `%` solto e as sequências que não formam UTF-8 válido para `%25`, como o `Uri` do .NET faz. Assim o Express não falha e o texto chega às rotas como no legado.
- **`caminho` do `404` de rota (hotfix).** Passou a ser calculado a partir da URL original, como o legado: caracteres não reservados decodificados (`%75` vira `u`), escapes válidos em maiúsculas (`%2f` vira `%2F`) e `%` solto como `%25`.
- **Cabeçalho `X-Powered-By`** desligado (o legado não anuncia o framework, e o Sonar aponta a divulgação de versão).
- **`.prettierignore`** com `test/fixtures`: o Prettier reformatava os JSON capturados do legado (um caso por linha), gerando diffs de milhares de linhas.

### 18.7 Divergências e ressalvas

- **Única diferença restante em caminhos:** no `caminho` de um `404` com escape que não é UTF-8 válido (`/api/%C3%28`), o legado decodifica o que vem depois do byte inválido (`/api/%C3(`) e a nova API o escapa (`/api/%25C3%2528`). Só aparece em `404` de rota, com bytes que nenhum cliente real envia.
- **Id acima do maior `bigint`** (9223372036854775807) é `404` direto, sem consulta ao banco. O legado concatenava o número no SQL e também respondia `404`, depois de consultar.
- **`Infinity` e `NaN`** no override não são aceitos (seção 17.4).
- **Não portado:** cache de pessoas, acúmulo de metas em memória, log de consolidação e demais estados globais, que não chegam à resposta. Isso elimina também as consultas de meta por indicador e de definição por item.

### 18.8 Organização e validação

- `src/resumo-reuniao/`: `filtro-reuniao-id.ts` (lê o caminho), `semaforo-resumo.ts`, `resumo-reuniao.repository.ts` (a consulta), `resumo-reuniao.mapper.ts`, `resumo-reuniao.service.ts`, `resumo-reuniao.controller.ts` e os tipos (que também alimentam o OpenAPI). O controller tem a rota documentada `:id/resumo` e uma rota `{*caminho}` oculta da documentação, que reproduz os caminhos atípicos aceitos pelo legado.
- `src/common/texto/caminho-como-legado.ts`: decodificação e leitura de segmentos, compartilhada com o dashboard.
- **Testes:** unitários para cada módulo; integração com banco simulado (contrato, consulta única e nomeada, indicadores com override, itens aninhados, várias formas de caminho, `400`, `404`, `405`, `500` sem vazamento e banco indisponível); e integração com Postgres real, que compara 65 casos com a resposta capturada do legado (`test/fixtures/resumo-reuniao-legado.json`) e confere os índices e planos de execução.

---

## 19. Implantação em VPS

A API está publicada em `https://projectpgr-pgrstack-pz89vu-19a65e-168-231-92-86.sslip.io`, em um servidor com painel Dokploy (Traefik como proxy, Let's Encrypt para o certificado). O servidor é compartilhado com outros projetos, então a stack usa limites conservadores.

### 19.1 Compose de produção

- **Arquivo separado** (`docker-compose.prod.yml`): o `docker-compose.yml` continua sendo o do desafio, com senha fixa e porta do banco publicada. O de produção exige `PGR_DB_PASSWORD` (falha cedo se faltar), não publica porta nenhuma e deixa o proxy chegar à API pela rede interna.
- **Carga automática e idempotente** (`pgr-carga`): na primeira subida o banco está vazio, então o serviço aplica o esquema, gera os dados com a mesma semente do desafio (`20261130`) e carrega os CSVs. Nos deploys seguintes detecta que já há dados e só garante os índices (`CREATE INDEX IF NOT EXISTS`). A API só sobe depois que a carga termina (`service_completed_successfully`), então nunca atende contra um banco incompleto.
- **Mesma lista de tabelas** em `scripts/tabelas-da-carga.txt`, lida pela carga do contêiner.
- **Base da imagem de carga:** `postgres:16-alpine` com Node. A primeira versão usava `node:22-alpine` e instalava `postgresql16-client`, que não existe nas versões recentes do Alpine; o build quebrou na VPS e passou a depender de uma versão que muda sozinha. O cliente `psql` vem agora da mesma imagem do banco, sem desencontro de versão.

### 19.2 O que a máquina muda no desempenho

O ganho de 27–29 consultas para 1 não depende do servidor. O que depende:

- **Banco na mesma máquina.** Cada consulta custa uma ida e volta; na rede interna do Docker é desprezível. Com banco remoto, o legado (27–29 idas e voltas) sofreria muito mais que a API nova.
- **Ajustes do Postgres** (`postgres -c ...`): `shared_buffers=256MB`, `effective_cache_size=768MB` e `work_mem=8MB` (por padrão, ajustáveis por variável); `random_page_cost=1.1` (disco SSD, o padrão 4 favorece varredura sequencial); `jit=off` (a compilação JIT custa dezenas de milissegundos e não compensa em consultas curtas de API); `max_connections=100`, com o pool da API em 20.
- **Memória.** A base tem cerca de 424 mil linhas e cabe em cache; depois da primeira leitura as consultas não tocam o disco.

### 19.3 Medição na VPS

40 requisições sequenciais por rota, contra a URL pública. "Servidor" é o `tempo_ms` devolvido pela própria API; "total" inclui a rede até o servidor e o TLS.

| Rota | Consultas | Servidor p50 / p95 | Total p50 |
|---|---|---|---|
| `/api/reunioes/5/resumo` | 1 | 6 ms / 10 ms | 89 ms |
| `/api/dashboard/2` | 2 | 5 ms / 7 ms | 100 ms |
| `/api/piaps` | 3 | 5 ms / 7 ms | 85 ms |
| `/api/escalonamentos` | 1 | 3 ms / 5 ms | 86 ms |
| `/api/reunioes` | 1 | 4 ms / 6 ms | 88 ms |

Cerca de 80 ms do total é a rede entre o computador de medição e a VPS (não é da aplicação). O tempo de servidor fica na mesma ordem de grandeza da medição local (2,7–3,5 ms no `resumo`), com uma pequena diferença esperada pelo processador compartilhado. Não foi feito teste de carga na VPS, porque ela atende outros projetos em produção.

As respostas da VPS foram comparadas com as da instância local (dados gerados pela mesma semente): `/api/escalonamentos`, `/api/reunioes`, `/api/piaps`, `/api/dashboard/2`, `/api/reunioes/5/resumo` e `/docs-json` são idênticas (descontando `tempo_ms`).

### 19.4 Ressalvas

- **Domínio.** Foi usado um nome `sslip.io`, que resolve para o IP da VPS sem configurar DNS, com certificado Let's Encrypt válido. Para um nome próprio basta trocar o domínio no Dokploy e fazer novo deploy.
- **Senha do banco** fica só na aba Environment do Dokploy, não no repositório.
- **Observabilidade:** o coletor, o Prometheus, o Loki, o Tempo e o Grafana sobem no mesmo compose (seção 22).

### 19.5 Página inicial em `GET /`

O endereço público abria com `404`, que era o comportamento do legado para a raiz. Como a API agora é publicada para ser avaliada, a raiz mostra uma página em português com botão para `/docs`, botão para `/status` (seção 20) e a lista das rotas. O link para o `/docs-json` foi retirado da página por não ser útil a quem só quer navegar (o documento continua disponível).

- **Divergência intencional do legado:** `GET /` deixa de ser `404`. As demais rotas e o contrato de erro não mudam; qualquer outro método em `/` continua `405`.
- **Sem dependências externas:** HTML e CSS embutidos, sem script e sem CDN, então abre mesmo sem internet (ao contrário do `/docs`, que carrega o Scalar de um CDN).
- **Sem divergência com a documentação:** um teste compara as rotas listadas na página com as do `/docs-json`; se uma rota nova for documentada e esquecida na página, o teste quebra.
- **Onde fica:** `src/docs/pagina-inicial.ts`, registrada junto da documentação em `configurarDocumentacao`. A raiz não fica no módulo de saúde porque não é uma rota de negócio e, como o `/docs`, só existe na aplicação real.

## 20. Página de status em `GET /status`

O botão "Status da API" da página inicial levava ao JSON cru do `/health`, que só diz se o banco respondeu naquele instante. Para saber como a API anda ao longo do tempo, `/status` mostra o estado atual e o histórico recente em gráficos.

### 20.1 O que a página mostra

- **Estado atual:** Operacional, Instável ou Fora do ar, com o motivo em português. *Fora do ar* é banco sem resposta; *Instável* é banco respondendo em mais de 500 ms ou 5% ou mais de erros 5xx nos últimos 5 minutos (só avaliado com pelo menos 5 requisições, para um único erro não derrubar o estado); caso contrário, *Operacional*. Erros 4xx não contam, porque são entrada inválida do cliente e não falha da API.
- **Indicadores:** banco (no ar e tempo de resposta), requisições, erros de servidor e taxa, latência p95 e média, tempo no ar e consultas SQL acumuladas.
- **Gráficos:** requisições por período (barras empilhadas: sucesso, 4xx, 5xx) e tempo de resposta (linhas de média e p95). Três janelas por link: última hora (1 ponto por minuto), 6 horas (1 por 5 minutos) e 24 horas (1 por 15 minutos).

### 20.2 Decisões

- **Histórico em memória do processo, por minuto.** O middleware de requisições já mede cada resposta; ele agora também alimenta `HistoricoStatus`, que guarda baldes de 1 minuto por 24 horas (1.440 baldes, memória desprezível e limitada: baldes antigos são descartados). Sem banco, sem tabela nova, sem custo na consulta.
- **Custo assumido:** o histórico **recomeça quando a API reinicia** (a página informa desde quando mede). O histórico durável fica no Prometheus e no Grafana (seção 22); esta página não os substitui, só dá visão rápida e pública sem depender deles.
- **p95 por faixas.** Cada balde guarda contagens por faixa de tempo (5, 10, 25, 50, 100, 250, 500, 1000 e 2500 ms) em vez de todas as medições. Isso permite somar minutos em pontos de 5 ou 15 minutos e calcular o p95 do conjunto, algo que não se faz com a média dos p95. O valor é aproximado (limite superior da faixa, nunca acima da máxima observada), e a página avisa.
- **A própria página não conta.** A atualização automática (a cada 30 s) inflaria o gráfico; por isso `/status` fica de fora do histórico. As demais rotas, inclusive `/health`, contam.
- **Sem JavaScript e sem recurso externo.** Os gráficos são SVG gerados no servidor, com dica (`title`) em cada barra e ponto, e a página recarrega por `<meta refresh>`. Abre sem internet, ao contrário do `/docs`.
- **Fora do OpenAPI.** É uma página, não parte do contrato da API (`@ApiExcludeController`). Qualquer método diferente de GET responde `405` como nas demais rotas.
- **Divergência intencional do legado:** `/status` não existia (seria `404`). Nenhuma rota legada mudou.
- **Onde fica:** `src/status/` (`historico-status.ts`, `status.service.ts`, `pagina-status.ts`, `status.controller.ts`). `escaparHtml` foi extraído para `src/common/texto/` e passou a ser usado pelas três páginas HTML (antes estava duplicado).

## 21. Visualizador de respostas em `GET /visualizar`

Os links das rotas na página inicial abriam o JSON cru, numa linha só. Agora abrem `/visualizar?rota=<rota>`, que consulta a rota e mostra a resposta formatada e colorida, com o status (verde, amarelo ou vermelho), o tempo, o tamanho e um link para o JSON bruto. Um campo permite trocar a rota e os filtros sem sair da página. As rotas com parâmetro (`/api/dashboard/{plantaId}` e `/api/reunioes/{id}/resumo`) abrem um exemplo (`/api/dashboard/2` e `/api/reunioes/5/resumo`), indicado na página inicial.

### 21.1 Decisões

- **O contrato das rotas não muda.** A alternativa seria a própria rota devolver HTML quando o navegador pede (`Accept: text/html`), mas isso muda a resposta da API conforme o cliente e quebraria a paridade com o legado, que sempre devolve JSON. O visualizador é uma página à parte; `/api/...` e `/health` continuam devolvendo exatamente o mesmo JSON.
- **Consulta real, pela própria API.** O servidor chama a rota em `127.0.0.1`, na porta em que a requisição chegou, e mostra a resposta como ela é, inclusive erros (`404`, `400`). Assim a página reflete o comportamento real, sem duplicar regras de negócio, e funciona para qualquer rota nova sem código extra.
- **Só rotas da API.** A rota precisa começar com `/api` ou `/health`, sem esquema, host ou fragmento, com até 512 caracteres. Como o destino é sempre `127.0.0.1` e a porta da própria aplicação, não há como usar a página para chamar outro servidor. Rota inválida responde `400` com mensagem em português; falha na consulta responde `502` com aviso amigável. Limite de 10 s por consulta.
- **Formatação no servidor, sem JavaScript.** O JSON é indentado e colorido no servidor (chaves, textos, números e literais), sempre escapado. A formatação percorre o valor já interpretado, sem expressão regular sobre o texto, e um teste garante que o resultado, sem as cores, é idêntico ao `JSON.stringify` indentado; respostas acima de 1 MB não são formatadas (a página indica o link do JSON bruto). Como as demais páginas, não carrega nada de fora.
- **Fora das contagens e do OpenAPI.** A consulta interna aparece normalmente no histórico do `/status` (é uma chamada real à rota), mas a página `/visualizar` em si não conta, para não dobrar a contagem. Não faz parte do contrato da API (`@ApiExcludeController`); métodos diferentes de GET respondem `405`.
- **Onde fica:** `src/visualizador/`.

## 22. Stack de observabilidade na VPS

A aplicação já enviava logs, métricas e rastreamento por OTLP (seção 14.7). O `docker-compose.prod.yml` passou a subir também quem recebe, guarda e mostra esses sinais, com *dashboard* e alertas provisionados por arquivo.

### 22.1 Serviços

| Serviço | Imagem | Função | Memória máxima |
|---|---|---|---|
| `pgr-otel-collector` | `otel/opentelemetry-collector-contrib:0.166.0` | Recebe OTLP/HTTP da API e distribui: métricas para o Prometheus, rastreios para o Tempo, logs para o Loki | 256 MB |
| `pgr-prometheus` | `prom/prometheus:v3.16.0` | Guarda as métricas (lê o coletor a cada 15 s), retenção de 15 dias | 512 MB |
| `pgr-loki` | `grafana/loki:3.7.11` | Guarda os logs, retenção de 7 dias | 512 MB |
| `pgr-tempo` | `grafana/tempo:2.10.10` | Guarda os rastreios, retenção de 7 dias | 512 MB |
| `pgr-grafana` | `grafana/grafana:13.3.2` | Painel, exploração e alertas, com login | 384 MB |

### 22.2 Decisões

- **Serviços separados, não uma imagem "tudo em um".** Cada componente tem versão fixa, configuração versionada em `observabilidade/` e limite de memória próprio. É a mesma topologia de um ambiente real, e trocar um destino (por exemplo, Tempo por Jaeger ou tudo por Datadog) é mudar o coletor, não a aplicação. **Custo:** cinco contêineres a mais, cerca de 2,2 GB de memória no limite, aceitável na VPS (31 GB, com cerca de metade livre).
- **A API só conhece o coletor.** O endereço `http://pgr-otel-collector:4318` é a única configuração de observabilidade da API. O coletor tem `memory_limiter` (para não derrubar a VPS se um destino cair e os dados acumularem) e envio em lote.
- **Nada publicado, exceto o Grafana.** Coletor, Prometheus, Loki e Tempo só existem na rede interna do compose (`expose`, sem `ports`). O Grafana é publicado pelo Traefik do Dokploy, com HTTPS, em um domínio próprio.
- **Grafana com login, sem acesso anônimo.** O painel é para quem opera a API, não para o avaliador, que tem a página pública `/status` (seção 20). Usuário administrador por `GRAFANA_ADMIN_USER` (padrão `admin`) e senha **obrigatória** por `GRAFANA_ADMIN_PASSWORD`, definida só na aba Environment do Dokploy (o compose falha se ela faltar). Cadastro de novos usuários, acesso anônimo e envio de estatísticas ao fabricante ficam desligados. A senha da variável só vale na criação do volume `pgr_grafana_data`; depois disso, troca-se pela interface.
- **Tudo provisionado por arquivo.** Fontes de dados, *dashboard* e regras de alerta são lidos de `observabilidade/grafana/` na subida. Um volume novo ou um Grafana recriado volta igual, sem clicar em nada, e qualquer mudança passa por revisão no repositório. O *dashboard* provisionado não é editável pela interface, de propósito.
- **Log, rastreio e métrica ligados.** No Loki, o `trace_id` de cada linha vira link para o rastreio no Tempo; no Tempo, cada rastreio tem link para os logs daquele `trace_id`. A busca de logs aceita o identificador com ou sem zeros à esquerda, porque o Tempo os omite ao exibir alguns rastreios.
- **Sem coleta dos logs do Docker.** Os logs chegam pelo OTLP (seção 14.7); nenhum serviço monta o diretório de contêineres da VPS, que é compartilhada com outros projetos.
- **Volumes nomeados** (`pgr_prometheus_data`, `pgr_loki_data`, `pgr_tempo_data`, `pgr_grafana_data`): novos deploys preservam o histórico.

### 22.3 Dashboard "CR Digital - API"

Um filtro de rota no topo vale para todos os painéis.

- **Indicadores:** requisições por segundo, latência p95, parcela de erros 5xx e consultas SQL por requisição.
- **Gráficos:** requisições e latência p95 por rota, respostas por status, consultas SQL por requisição por rota, latência p95 de cada consulta pelo nome (`piaps.listar`…), conexões do pool por estado e erros de consulta.
- **Logs da API** (Loki) e **rastreios recentes** (Tempo), filtrados pela mesma rota.

### 22.4 Alertas

| Alerta | Condição | Por quanto tempo |
|---|---|---|
| Latência p95 acima de 500 ms | p95 de uma rota > 500 ms | 5 min |
| Erros de servidor acima de 5% | respostas 5xx / total > 5% | 5 min |
| Pool de conexões saturado | conexões em espera > 0 | 2 min |
| Consultas SQL por requisição acima de 5 | média de uma rota > 5 (hoje o máximo é 3) | 5 min |

Sem dados (API parada ou rota sem tráfego) não dispara alerta: quem detecta API fora do ar é o `HEALTHCHECK` e a página `/status`. Os alertas aparecem no Grafana; não foi configurado envio por e-mail ou Slack, porque depende de credenciais do ambiente de quem opera.

### 22.5 Como foi verificado

O compose de produção completo foi levantado localmente, com as portas publicadas por um arquivo de sobreposição, e recebeu tráfego em todas as rotas:

- o Prometheus recebeu as métricas `pgr_http_request_duration_milliseconds`, `pgr_http_request_db_queries`, `pgr_db_query_duration_milliseconds` e `pgr_db_pool_connections`, com o rótulo `http_route` no padrão da rota;
- o Tempo recebeu o rastreio `GET /api/piaps` com as três consultas como filhas;
- o Loki recebeu as linhas `requisicao concluida` com `trace_id`, `rota` e `status`, e a busca pelo `trace_id` de um rastreio do Tempo encontrou a linha correspondente;
- no Grafana, as três fontes de dados responderam OK, o *dashboard* foi provisionado e cada um dos 13 painéis retornou dados (exceto "Erros de consulta", vazio porque nenhuma consulta falhou), e as quatro regras de alerta foram avaliadas sem erro.
