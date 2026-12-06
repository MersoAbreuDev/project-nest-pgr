# project-pgr

Backend de substituicao do CR Digital (legado em `../legado/`), em NestJS (Node + TypeScript) com acesso direto ao PostgreSQL via `pg` (pool de conexoes).

## Status das rotas

| Rota | Status |
|---|---|
| `GET /health` | Implementada |
| `GET /api/escalonamentos` | Implementada |
| `GET /api/piaps` | Implementada |
| `GET /api/reunioes` | Implementada |
| `GET /api/dashboard/:plantaId` | Implementada |
| `GET /api/reunioes/:id/resumo` | Implementada |

## Documentacao da API (OpenAPI + Scalar)

Com a aplicacao no ar, a documentacao interativa fica em:

- `http://localhost:3300/docs`: documentacao em Scalar, com exemplos, trechos de codigo e botao para executar as requisicoes (a pagina carrega o Scalar de um CDN, entao precisa de internet)
- `http://localhost:3300/docs-json`: documento OpenAPI (importavel no Insomnia ou Postman)

## Observabilidade

A aplicacao ja emite logs, metricas e rastreamento no padrao OpenTelemetry (detalhes na secao 14 de `DECISOES.md`). A stack de coleta e visualizacao entra na etapa de implantacao.

- Toda resposta traz o cabecalho `x-request-id` (o cliente pode enviar o proprio).
- Os logs saem em JSON na saida padrao, uma linha por requisicao, com rota, status, duracao e consultas SQL:

```bash
docker compose logs -f pgr-api
```

- `LOG_LEVEL=debug` mostra tambem as sondas de `/health`.

## Variaveis de ambiente

Todas sao opcionais. Os padroes sao os mesmos do legado, entao funcionam direto com o banco do `docker-compose.yml` da raiz do repositorio.

| Variavel | Padrao | Descricao |
|---|---|---|
| `PORT` | `3300` | Porta HTTP da aplicacao |
| `PGR_DB_HOST` | `localhost` | Host do PostgreSQL |
| `PGR_DB_PORT` | `55432` | Porta do PostgreSQL |
| `PGR_DB_NAME` | `pgr_teste` | Nome do banco |
| `PGR_DB_USER` | `pgr_dev` | Usuario do banco |
| `PGR_DB_PASSWORD` | `pgr_dev_password` | Senha do banco |
| `PGR_DB_POOL_MAX` | `20` | Maximo de conexoes no pool |
| `PGR_DB_CONNECTION_TIMEOUT_MS` | `3000` | Tempo maximo para obter conexao antes de falhar (ms) |
| `LOG_LEVEL` | `info` | Nivel dos logs JSON: `fatal`, `error`, `warn`, `info`, `debug`, `trace` ou `silent` |

Valores vazios ou invalidos (ex.: `PORT=abc`) caem no padrao. Exemplo:

```bash
PORT=3300 PGR_DB_HOST=localhost PGR_DB_PORT=55432 npm run start:prod
```

## Pre-requisitos

- Docker e Docker Compose
- Node.js 20 ou superior (necessario para a carga de dados e para rodar sem Docker)
- Banco PostgreSQL no ar e carregado (`./scripts/carga.sh`)

## Estrutura de infra

| Arquivo | Funcao |
|---|---|
| `docker-compose.yml` | Servico `pgr-postgres` (mesmo modelo fornecido no desafio) e servico `pgr-api` |
| `Dockerfile` | Build em dois estagios (compila com todas as dependencias, imagem final so com as de producao) |
| `scripts/carga.sh` | Gera os dados sinteticos, sobe o banco, aplica o esquema, carrega os CSVs e cria os indices |
| `scripts/aplicar-indices.sh` | Cria os indices em um banco ja carregado (pode rodar varias vezes) |
| `scripts/gerar-dados.js` | Gerador deterministico dos CSVs (semente `20261130`) |
| `sql/schema.sql` | Esquema das tabelas |
| `sql/indices.sql` | Indices de apoio as consultas (versionados e idempotentes) |

Os CSVs em `sql/dados/` sao gerados pela carga e nao sao versionados.

## Como rodar com Docker

```bash
./scripts/carga.sh
docker compose up -d --build pgr-api
```

A API fica em `http://localhost:3300`. Se a porta estiver ocupada (por exemplo, pelo legado), use outra:

```bash
API_PORT=3301 docker compose up -d --build pgr-api
```

Dentro do compose a API se conecta ao banco pelo nome do servico (`pgr-postgres:5432`), sem passar pela porta publicada no host.

Comandos uteis:

```bash
docker compose ps
docker compose logs -f pgr-api
docker compose down
```

`docker compose down` mantem os dados (volume `pgr_postgres_data`). Para apagar tudo, incluindo os dados, use `docker compose down -v`.

O container `pgr-postgres` usa o nome e a porta `55432` do compose do desafio. Se o compose da raiz do repositorio estiver rodando, derrube-o antes (`docker compose -f ../docker-compose.yml down`) para evitar conflito de nome e de porta.

## Como rodar sem Docker para a API

Mantenha apenas o banco no Docker (`./scripts/carga.sh`) e rode a API com Node:

```bash
npm install
npm run build
npm run start:prod        # ou: npm run start:dev (com watch)
```

Verificacao rapida:

```bash
curl http://localhost:3300/health
```

Banco no ar (`200`):

```json
{
  "status": "ok",
  "servico": "cr-digital-legado",
  "banco": "postgres",
  "ultimaRequisicaoEm": "2026-12-03T22:00:00.000Z",
  "consultasAcumuladas": 1
}
```

Banco fora (`500`):

```json
{
  "status": "erro",
  "servico": "cr-digital-legado",
  "banco": "offline",
  "detalhe": "ECONNREFUSED"
}
```

## Testes

```bash
npm test            # unitarios
npm run test:cov    # unitarios com cobertura (falha se ficar abaixo de 90%)
npm run test:e2e    # integracao HTTP (banco mockado, nao precisa de Docker)
npm run test:e2e:db # integracao contra o Postgres real (exige o banco no ar e carregado)
```

As decisoes tecnicas (tratamento de erros, estrategia de testes, desempenho) estao em [DECISOES.md](./DECISOES.md).
