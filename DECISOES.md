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
- O `DatabaseService` mantém um contador de consultas (`queriesExecuted`) para o `/health` e, mais importante, para **provar** a redução de consultas por requisição.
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
- **Estado atual:** 100% nas quatro métricas, 112 testes.
- **Excluídos da medição:** `main.ts` (apenas *bootstrap*) e `*.module.ts` (apenas declaração de dependências, sem lógica). É o critério comum de cobertura; os módulos são exercitados de fato pelos testes de integração, que sobem o `AppModule` real.
- **Dublês:** `pg` é substituído por um *mock*, então os testes de `DatabaseService` verificam as opções do pool, o contador de consultas (inclusive quando falha) e o encerramento do pool, sem precisar de banco.

### 7.2 Integração (recomendados): HTTP real, banco mockado

- `npm run test:e2e` sobe a aplicação Nest completa (módulos, filtro global, roteamento) e faz requisições HTTP com `supertest`.
- **O banco é substituído** (`overrideProvider(DatabaseService)`), então os testes são herméticos: rápidos, determinísticos e **não exigem Docker**.
- Um *controller* usado somente nos testes (`test/support/errors-test.controller.ts`) lança cada tipo de erro, para provar o comportamento fim a fim: 404, 405 em todos os métodos, erros de domínio, validação em lista, 403, erro com status HTTP arbitrário, erro inesperado, valor lançado que não é `Error`, e os três tipos de erro de banco.
- Verificam-se também as garantias de segurança: o corpo **não** contém a mensagem interna e o log do servidor **contém** a causa real.

### 7.3 Por que o banco é mockado nesta fase

O que está sob teste agora é o **contrato HTTP e o tratamento de erros**, que não dependem de dados. Testes contra Postgres real entram junto com as rotas de dados (seção 10), onde o que se valida é a **consulta SQL** e a correção dos números. Misturar os dois tipos agora tornaria a suíte lenta e frágil sem validar nada a mais.

Além da suíte automatizada, o comportamento foi conferido **contra o legado em execução** (seção 5).

## 8. Configuração e infraestrutura

- **Variáveis de ambiente opcionais**, com padrões idênticos ao legado: funcionam direto com o `docker-compose.yml` fornecido. Valores vazios ou inválidos (`PORT=abc`) caem no padrão em vez de derrubar a aplicação.
- **Configuração em funções puras** (`loadServerPort`, `loadDatabaseConfig`) que recebem o ambiente por parâmetro: testáveis sem manipular `process.env` global.
- **Docker próprio para a nova API**, no mesmo `docker-compose.yml` do desafio, mas sem acoplar à rede do legado: o serviço `pgr-api` usa a imagem do próprio projeto (multi-stage em `node:22-alpine`, com `HEALTHCHECK`) e o banco `pgr-postgres` fornecido permanece idêntico.
- **Dados de carga não são versionados:** os CSVs gerados (~34 MB) ficam fora do Git (`/sql/dados` no `.gitignore`); o `scripts/carga.sh` e o `gerar-dados.js` os recriam de forma reprodutível.

## 9. Convenções do projeto

- **Sem comentários no código.** Nomes de funções e testes descrevem o comportamento; quando algo precisa de explicação, ela vive aqui, neste documento.
- **Commits sem assinatura e sem `Co-authored-by`.**
- **Uma rota por vez**, cada uma em sua *branch* e PR (`feature/...`), com testes junto.
- **Português nas mensagens ao cliente**, igual ao legado.

## 10. Plano de otimização das próximas rotas

| Rota | Problema no legado | Abordagem |
|---|---|---|
| `GET /api/escalonamentos` | N+1 | Uma consulta com `JOIN` (ou duas, com `ANY($1)` para os filhos) |
| `GET /api/piaps` | N+1 | Idem; filtros e ordenação no SQL, não em memória |
| `GET /api/reunioes` | N+1 | Idem; paginação/filtro no banco |
| `GET /api/dashboard/:plantaId` | Dezenas de consultas, estado global | Agregações (`COUNT … FILTER`, `GROUP BY`) em poucas consultas |
| `GET /api/reunioes/:id/resumo` | N+1 e dependências cruzadas | Consultas em lote + montagem em memória |

**Transversal:** índices nas colunas de filtro/junção (confirmados com `EXPLAIN ANALYZE` antes e depois), e medição de consultas por requisição via `queriesExecuted` para comprovar a melhora (de 20–96 consultas para um número pequeno e constante).

## 11. Trade-offs e pontos em aberto

| Ponto | Situação |
|---|---|
| Banco fora do ar responde `500` em vez de `503` | Mantido por paridade com o legado; trocar é uma linha em `error-mapper.ts` caso o contrato possa mudar |
| Sem cache | Reavaliar após medir as rotas otimizadas (seção 4) |
| Testes de integração com Postgres real | Entram junto com as rotas de dados |
| Sem autenticação | O legado não tem; fora do escopo do desafio |
| Sem *rate limiting* e *logs* estruturados (JSON) | Não exigidos; seriam o próximo passo para produção |
