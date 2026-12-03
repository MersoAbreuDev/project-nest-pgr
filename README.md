# project-pgr

Backend de substituicao do CR Digital (legado em `../legado/`), em NestJS (Node + TypeScript) com acesso direto ao PostgreSQL via `pg` (pool de conexoes).

## Status das rotas

| Rota | Status |
|---|---|
| `GET /health` | Implementada |
| `GET /api/escalonamentos` | Pendente |
| `GET /api/piaps` | Pendente |
| `GET /api/reunioes` | Pendente |
| `GET /api/dashboard/:plantaId` | Pendente |
| `GET /api/reunioes/:id/resumo` | Pendente |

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

Valores vazios ou invalidos (ex.: `PORT=abc`) caem no padrao. Exemplo:

```bash
PORT=3300 PGR_DB_HOST=localhost PGR_DB_PORT=55432 npm run start:prod
```

## Pre-requisitos

- Node.js 20 ou superior
- Banco PostgreSQL no ar e carregado (na raiz do repositorio: `./scripts/carga.sh`)

## Como rodar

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
```

As decisoes tecnicas (tratamento de erros, estrategia de testes, desempenho) estao em [DECISOES.md](./DECISOES.md).
