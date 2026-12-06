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

Com a aplicacao no ar, a raiz (`http://localhost:3300/`) mostra uma pagina inicial com os botoes para a documentacao e para o status, e a documentacao interativa fica em:

- `http://localhost:3300/docs`: documentacao em Scalar, com exemplos, trechos de codigo e botao para executar as requisicoes (a pagina carrega o Scalar de um CDN, entao precisa de internet)
- `http://localhost:3300/docs-json`: documento OpenAPI (importavel no Insomnia ou Postman)
- `http://localhost:3300/visualizar?rota=/api/piaps`: mostra a resposta de qualquer rota `GET` da API formatada e colorida, com status, tempo e tamanho (os links da pagina inicial abrem aqui; a rota em si continua devolvendo o JSON cru)
- `http://localhost:3300/status`: pagina de status, com o estado atual e graficos de requisicoes e tempo de resposta da ultima hora, 6 horas ou 24 horas (o historico fica em memoria e recomeca quando a API reinicia)

## Observabilidade

A aplicacao emite logs, metricas e rastreamento no padrao OpenTelemetry (detalhes na secao 14 de `DECISOES.md`). Com `OTEL_EXPORTER_OTLP_ENDPOINT` definido, envia os tres sinais por OTLP/HTTP para um coletor; sem ela, nada e enviado e os logs ficam so na saida padrao.

- Toda resposta traz o cabecalho `x-request-id` (o cliente pode enviar o proprio).
- Os logs saem em JSON na saida padrao, uma linha por requisicao, com rota, status, duracao e consultas SQL:

```bash
docker compose logs -f pgr-api
```

- `LOG_LEVEL=debug` mostra tambem as sondas de `/health`.

Em producao (`docker-compose.prod.yml`), a API envia os sinais para um coletor OpenTelemetry, que distribui para Prometheus (metricas), Loki (logs) e Tempo (rastreios). O Grafana mostra tudo, com login, no dashboard "CR Digital - API" e quatro alertas (latencia p95, erros 5xx, pool saturado e consultas por requisicao). A configuracao fica em `observabilidade/` e e provisionada na subida (detalhes na secao 22 de `DECISOES.md`).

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
| `OTEL_EXPORTER_OTLP_ENDPOINT` | (vazio) | Endereco OTLP/HTTP do coletor (ex.: `http://pgr-otel-collector:4318`); vazio deixa a telemetria desligada |
| `OTEL_SDK_DISABLED` | `false` | `true` desliga a telemetria mesmo com o endereco definido |
| `OTEL_SERVICE_NAME` | `pgr-api` | Nome do servico nos sinais enviados |
| `PGR_AMBIENTE` | `local` | Ambiente informado nos sinais (`deployment.environment.name`) |
| `OTEL_METRIC_EXPORT_INTERVAL` | `15000` | Intervalo de envio das metricas (ms) |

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
| `docker-compose.prod.yml` | Producao: Postgres ajustado, carga automatica, API sem porta publicada e stack de observabilidade (ver "Implantacao em VPS") |
| `observabilidade/` | Configuracao do coletor OpenTelemetry, Prometheus, Loki, Tempo e Grafana (fontes de dados, dashboard e alertas) |
| `Dockerfile.carga` | Imagem da carga de dados da producao (psql 16 e Node) |
| `scripts/carga-container.sh` | Carga idempotente usada pela producao |
| `scripts/tabelas-da-carga.txt` | Lista de tabelas e colunas da carga |
| `Dockerfile` | Build em dois estagios (compila com todas as dependencias, imagem final so com as de producao) |
| `scripts/carga.sh` | Gera os dados sinteticos, sobe o banco, aplica o esquema, carrega os CSVs e cria os indices |
| `scripts/aplicar-indices.sh` | Cria os indices em um banco ja carregado (pode rodar varias vezes) |
| `scripts/gerar-dados.js` | Gerador deterministico dos CSVs (semente `20261130`) |
| `sql/schema.sql` | Esquema das tabelas |
| `sql/indices.sql` | Indices de apoio as consultas (versionados e idempotentes) |

Os CSVs em `sql/dados/` sao gerados pela carga e nao sao versionados.

## Implantacao em VPS

A API esta no ar em `https://projectpgr-pgrstack-pz89vu-19a65e-168-231-92-86.sslip.io` (documentacao em `/docs`, status em `/status`, saude em `/health`), publicada por um painel Dokploy com Traefik e certificado Let's Encrypt.

`docker-compose.prod.yml` sobe estes servicos:

| Servico | Funcao |
|---|---|
| `pgr-postgres` | Postgres 16 com `shared_buffers`, `effective_cache_size`, `work_mem`, `random_page_cost=1.1` e `jit=off`; sem porta publicada |
| `pgr-carga` | Roda uma vez por deploy: aplica o esquema, gera e carrega os dados so se o banco estiver vazio e sempre garante os indices |
| `pgr-api` | Sobe depois que a carga termina; sem porta publicada (o proxy chega nela pela rede interna) |
| `pgr-otel-collector` | Recebe logs, metricas e rastreios da API por OTLP e distribui para os tres servicos abaixo |
| `pgr-prometheus` | Metricas, retencao de 15 dias |
| `pgr-loki` | Logs, retencao de 7 dias |
| `pgr-tempo` | Rastreios, retencao de 7 dias |
| `pgr-grafana` | Dashboard e alertas, com login; unico servico de observabilidade publicado pelo proxy |

Para reproduzir em qualquer maquina com Docker:

```bash
PGR_DB_PASSWORD=troque-esta-senha GRAFANA_ADMIN_PASSWORD=troque-esta-tambem \
  docker compose -f docker-compose.prod.yml up -d --build
```

Para testar localmente, publique as portas com um arquivo de sobreposicao:

```bash
printf 'services:\n  pgr-api:\n    ports:\n      - "3390:3300"\n  pgr-grafana:\n    ports:\n      - "3400:3000"\n' > /tmp/porta.yml
PGR_DB_PASSWORD=teste GRAFANA_ADMIN_PASSWORD=teste docker compose -f docker-compose.prod.yml -f /tmp/porta.yml up -d --build
curl http://localhost:3390/health
```

O Grafana fica em `http://localhost:3400` (usuario `admin`, senha de `GRAFANA_ADMIN_PASSWORD`) e abre direto no dashboard "CR Digital - API". A senha so vale na primeira subida (criacao do volume `pgr_grafana_data`); depois, troque pela interface.

Variaveis (todas opcionais, exceto as senhas): `PGR_DB_PASSWORD` (obrigatoria), `GRAFANA_ADMIN_PASSWORD` (obrigatoria), `GRAFANA_ADMIN_USER` (`admin`), `GRAFANA_ROOT_URL` (endereco publico do Grafana, usado nos links que ele gera), `PG_SHARED_BUFFERS` (`256MB`), `PG_EFFECTIVE_CACHE_SIZE` (`768MB`), `PG_WORK_MEM` (`8MB`), `PGR_DB_POOL_MAX` (`20`), `LOG_LEVEL` (`info`), `PGR_AMBIENTE` (`producao`) e `OTEL_SDK_DISABLED` (`false`; `true` desliga o envio de telemetria).

No Dokploy: servico do tipo Compose, origem Git deste repositorio, caminho `./docker-compose.prod.yml`, variaveis `PGR_DB_PASSWORD` e `GRAFANA_ADMIN_PASSWORD` na aba Environment, um dominio apontando para o servico `pgr-api`, porta `3300`, e outro para o servico `pgr-grafana`, porta `3000`. Depois de mudar dominios, e preciso fazer novo deploy.

A carga e idempotente: novos deploys preservam os dados. Para recarregar do zero, apague o volume `pgr_postgres_data`.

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
