# project-pgr

Backend que substitui a API legada do CR Digital (C# .NET 8) por uma versão em NestJS (Node + TypeScript), com acesso direto ao PostgreSQL. Mesmos caminhos, mesmo formato de resposta e mesmos códigos HTTP do legado, com muito menos consultas SQL por requisição.

As decisões técnicas, as métricas do legado comparadas com as do novo e a estratégia de testes estão em [DECISOES.md](./DECISOES.md).

## Subir o projeto local

### O que você precisa

- **Docker** em execução (Docker Desktop, Colima ou Docker Engine) com **Docker Compose v2**. Confira com `docker compose version`.
- As portas **3300** (API) e **55432** (banco) livres.
- Nada mais: não precisa de Node, .NET nem de script. O Docker faz o build, cria o banco, carrega os dados e sobe a API.

### Passo a passo

**1. Entre na pasta do projeto**

```bash
cd project-pgr
```

**2. Suba tudo com um comando**

```bash
docker compose up -d --build
```

Na primeira vez o Docker baixa as imagens e compila a API (alguns minutos). Nas próximas, leva segundos.

O que acontece, nesta ordem:

| Etapa | Serviço | O que faz |
|---|---|---|
| 1 | `pgr-postgres` | Sobe o PostgreSQL 16 (banco `pgr_teste`) e espera ficar saudável |
| 2 | `pgr-carga` | Cria as tabelas, gera os dados fictícios (cerca de 424 mil linhas) e carrega no banco. Só carrega se o banco estiver vazio; depois termina sozinho |
| 3 | `pgr-api` | Só sobe depois que a carga termina, então nunca atende com o banco incompleto |

**3. Confira se está pronto**

```bash
docker compose ps
```

Está pronto quando `pgr-postgres` e `pgr-api` aparecem como `healthy` (o `pgr-carga` some da lista ou aparece como `Exited (0)`, e isso é o esperado). Se quiser acompanhar a carga:

```bash
docker compose logs pgr-carga
```

Ela termina com `carga: concluida`.

**4. Teste**

```bash
curl http://localhost:3300/health
```

Resposta esperada:

```json
{"status":"ok","servico":"cr-digital-legado","banco":"postgres","ultimaRequisicaoEm":"...","consultasAcumuladas":1}
```

Pronto: a API está em `http://localhost:3300`.

## Acessar as APIs

### Pelo navegador

Abra **http://localhost:3300**. A página inicial tem botões para a documentação e para o status, e a lista das rotas. Clicar em uma rota abre a resposta formatada e colorida.

| Endereço | O que é |
|---|---|
| http://localhost:3300/ | Página inicial com links para tudo |
| http://localhost:3300/docs | Documentação interativa (Scalar), com exemplos e botão para executar cada rota. Precisa de internet, porque carrega o Scalar de um CDN |
| http://localhost:3300/docs-json | Documento OpenAPI, para importar no Insomnia ou no Postman |
| http://localhost:3300/visualizar?rota=/api/piaps | Mostra a resposta de qualquer rota da API formatada, com status, tempo e tamanho |
| http://localhost:3300/status | Estado atual da API e gráficos de requisições e tempo de resposta |

### Pelo terminal

| Rota | Exemplo |
|---|---|
| `GET /health` | `curl http://localhost:3300/health` |
| `GET /api/escalonamentos` | `curl "http://localhost:3300/api/escalonamentos?nivelOrigem=N1"` |
| `GET /api/piaps` | `curl "http://localhost:3300/api/piaps?status=ABERTO&top3=true"` |
| `GET /api/reunioes` | `curl "http://localhost:3300/api/reunioes?plantaId=1&nivel=N1"` |
| `GET /api/dashboard/:plantaId` | `curl "http://localhost:3300/api/dashboard/1?dias=5"` |
| `GET /api/reunioes/:id/resumo` | `curl http://localhost:3300/api/reunioes/5/resumo` |

Todos os filtros são opcionais. Os valores aceitos de cada um estão descritos em `/docs`. Para ver o JSON indentado no terminal, acrescente `| python3 -m json.tool` ao comando.

Todas as rotas são `GET`. Outro método responde `405` e uma rota que não existe responde `404`, como no legado.

## Dia a dia

```bash
docker compose ps                   # estado dos serviços
docker compose logs -f pgr-api      # logs da API (uma linha JSON por requisição)
docker compose stop                 # para, mantendo os dados
docker compose up -d                # sobe de novo, sem refazer a carga
docker compose down                 # remove os contêineres, mantendo os dados
docker compose down -v              # remove tudo, inclusive os dados
```

Depois de `down -v`, o próximo `docker compose up -d --build` recarrega os dados do zero.

Depois de mudar o código, aplique com `docker compose up -d --build pgr-api`.

## Se algo der errado

| Sintoma | Causa e solução |
|---|---|
| `Cannot connect to the Docker daemon` | O Docker não está aberto. Abra o Docker Desktop (ou inicie o Colima) e repita o comando |
| `port is already allocated` ou `address already in use` | Outra coisa usa a porta. Use outras: `API_PORT=3301 PGR_DB_PORT=55433 docker compose up -d --build`. No PowerShell: `$env:API_PORT="3301"; $env:PGR_DB_PORT="55433"; docker compose up -d --build`. A API passa a responder em `http://localhost:3301` |
| `container name "/pgr-postgres" is already in use` | O compose do desafio (na raiz do repositório original) ou o legado ainda está de pé. Derrube-o com `docker compose down` na pasta dele e repita |
| `curl: (7) Failed to connect` logo depois do `up` | A API ainda está iniciando ou a carga ainda roda. Confira com `docker compose ps` e `docker compose logs pgr-carga`, e tente de novo quando a API estiver `healthy` |
| `/health` responde `500` com `"banco":"offline"` | A API não alcança o banco. Veja `docker compose ps` e `docker compose logs pgr-postgres` |
| Rotas respondem `200` com listas vazias | O banco está sem dados. Rode `docker compose up -d` de novo (a carga só preenche se estiver vazio) ou, para recomeçar, `docker compose down -v` seguido de `docker compose up -d --build` |
| `/docs` abre em branco | A página carrega o Scalar de um CDN e precisa de internet. As rotas e o `/docs-json` funcionam sem ela |

## Rodar a API com Node (para desenvolver)

Use quando for mexer no código e quiser recarga automática. O banco continua no Docker; só a API roda no seu computador. Precisa de **Node.js 20 ou superior**.

**1. Suba apenas o banco e a carga**

```bash
docker compose up -d pgr-postgres pgr-carga
docker compose logs pgr-carga         # deve terminar com "carga: concluida"
```

**2. Instale e rode**

```bash
npm ci
npm run start:dev                     # com recarga automática ao salvar
```

Ou, sem recarga: `npm run build && npm run start:prod`.

A API responde em `http://localhost:3300`. Se a porta 3300 já estiver ocupada (por exemplo, pelo contêiner `pgr-api`), pare-o com `docker compose stop pgr-api` ou use `PORT=3301 npm run start:dev`.

Os padrões já apontam para o banco do compose (`localhost:55432`, usuário `pgr_dev`). Se o terminal tiver variáveis `PGR_DB_*` exportadas de outro projeto, a API usará essas e não conectará: remova-as com `unset PGR_DB_PASSWORD` (e as demais).

## Testes

```bash
npm ci
npm test              # unitários
npm run test:cov      # unitários com cobertura (falha se ficar abaixo de 90%)
npm run test:e2e      # integração HTTP com banco simulado (não precisa de Docker)
npm run test:e2e:db   # integração contra o Postgres real (exige o banco no ar e carregado)
```

Estado atual: 933 testes unitários com 100% de cobertura e 226 de integração com banco simulado. Os 220 casos com Postgres real comparam as respostas com as capturadas do legado.

## Variáveis de ambiente

Todas são opcionais. Os padrões funcionam direto com o banco do `docker-compose.yml`. Valores vazios ou inválidos (por exemplo, `PORT=abc`) caem no padrão.

| Variável | Padrão | Descrição |
|---|---|---|
| `PORT` | `3300` | Porta HTTP da API |
| `PGR_DB_HOST` | `localhost` | Host do PostgreSQL |
| `PGR_DB_PORT` | `55432` | Porta do PostgreSQL |
| `PGR_DB_NAME` | `pgr_teste` | Nome do banco |
| `PGR_DB_USER` | `pgr_dev` | Usuário do banco |
| `PGR_DB_PASSWORD` | `pgr_dev_password` | Senha do banco |
| `PGR_DB_POOL_MAX` | `20` | Máximo de conexões no pool |
| `PGR_DB_CONNECTION_TIMEOUT_MS` | `3000` | Tempo máximo para obter conexão (ms) |
| `LOG_LEVEL` | `info` | Nível dos logs: `fatal`, `error`, `warn`, `info`, `debug`, `trace` ou `silent` |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | (vazio) | Endereço OTLP/HTTP do coletor de telemetria; vazio deixa a telemetria desligada |
| `OTEL_SDK_DISABLED` | `false` | `true` desliga a telemetria mesmo com o endereço definido |
| `OTEL_SERVICE_NAME` | `pgr-api` | Nome do serviço nos sinais enviados |
| `PGR_AMBIENTE` | `local` | Ambiente informado nos sinais |
| `OTEL_METRIC_EXPORT_INTERVAL` | `15000` | Intervalo de envio das métricas (ms) |

No compose local (`docker-compose.yml`), só `API_PORT` (padrão `3300`) e `PGR_DB_PORT` (padrão `55432`) mudam as portas publicadas no seu computador.

## Observabilidade

Localmente, a telemetria fica desligada e os logs saem em JSON na saída padrão (`docker compose logs -f pgr-api`), uma linha por requisição, com rota, status, duração e número de consultas SQL. Toda resposta traz o cabeçalho `x-request-id`; se o cliente enviar o próprio, ele é mantido. `LOG_LEVEL=debug` mostra também as sondas de `/health`.

Em produção (`docker-compose.prod.yml`), a API envia logs, métricas e rastreios para um coletor OpenTelemetry, que os distribui para Prometheus, Loki e Tempo. O Grafana mostra tudo, com login, no dashboard "CR Digital - API" e em quatro alertas (latência p95, erros 5xx, pool saturado e consultas por requisição). A configuração fica em `observabilidade/`.

## Estrutura de arquivos

| Arquivo | Função |
|---|---|
| `docker-compose.yml` | Uso local: `pgr-postgres` (mesmo modelo do desafio), `pgr-carga` (carga dos dados) e `pgr-api` |
| `docker-compose.prod.yml` | Produção: Postgres ajustado, carga automática, API sem porta publicada e stack de observabilidade |
| `Dockerfile` | Build da API em dois estágios (a imagem final só leva as dependências de produção) |
| `Dockerfile.carga` | Imagem da carga de dados (`psql` 16 e Node) |
| `scripts/carga-container.sh` | Carga idempotente usada pelo `pgr-carga` |
| `scripts/carga.sh` | Alternativa sem contêiner de carga: gera os dados, sobe o banco e carrega (exige Node e bash) |
| `scripts/aplicar-indices.sh` | Cria os índices em um banco já carregado (pode rodar várias vezes) |
| `scripts/gerar-dados.js` | Gerador determinístico dos dados (semente `20261130`) |
| `scripts/tabelas-da-carga.txt` | Tabelas e colunas da carga |
| `sql/schema.sql` | Esquema das tabelas |
| `sql/indices.sql` | Índices de apoio às consultas (idempotentes) |
| `observabilidade/` | Configuração do coletor, Prometheus, Loki, Tempo e Grafana |
| `src/` e `test/` | Código da API e testes |

Os CSVs gerados em `sql/dados/` não são versionados.

## Implantação em VPS

A API está no ar em `https://projectpgr-pgrstack-pz89vu-19a65e-168-231-92-86.sslip.io` (documentação em `/docs`, status em `/status`), publicada por um painel Dokploy com Traefik e certificado Let's Encrypt.

Para reproduzir em qualquer máquina com Docker, com as duas senhas obrigatórias:

```bash
PGR_DB_PASSWORD=troque-esta-senha GRAFANA_ADMIN_PASSWORD=troque-esta-tambem \
  docker compose -f docker-compose.prod.yml up -d --build
```

Esse compose não publica portas. Para testá-lo localmente, publique a API e o Grafana com um arquivo de sobreposição:

```bash
printf 'services:\n  pgr-api:\n    ports:\n      - "3390:3300"\n  pgr-grafana:\n    ports:\n      - "3400:3000"\n' > /tmp/porta.yml
PGR_DB_PASSWORD=teste GRAFANA_ADMIN_PASSWORD=teste docker compose -f docker-compose.prod.yml -f /tmp/porta.yml up -d --build
curl http://localhost:3390/health
```

O Grafana fica em `http://localhost:3400` (usuário `admin`, senha de `GRAFANA_ADMIN_PASSWORD`) e abre direto no dashboard "CR Digital - API". A senha só vale na primeira subida; depois, troque pela interface.

Variáveis do compose de produção (todas opcionais, exceto as senhas): `PGR_DB_PASSWORD`, `GRAFANA_ADMIN_PASSWORD`, `GRAFANA_ADMIN_USER` (`admin`), `GRAFANA_ROOT_URL` (endereço público do Grafana), `PG_SHARED_BUFFERS` (`256MB`), `PG_EFFECTIVE_CACHE_SIZE` (`768MB`), `PG_WORK_MEM` (`8MB`), `PGR_DB_POOL_MAX` (`20`), `LOG_LEVEL` (`info`), `PGR_AMBIENTE` (`producao`) e `OTEL_SDK_DISABLED` (`false`).

No Dokploy: serviço do tipo Compose, origem Git deste repositório, caminho `./docker-compose.prod.yml`, variáveis `PGR_DB_PASSWORD` e `GRAFANA_ADMIN_PASSWORD` na aba Environment, um domínio para o serviço `pgr-api` (porta `3300`) e outro para o `pgr-grafana` (porta `3000`). Depois de mudar domínios, faça novo deploy. A carga é idempotente: novos deploys preservam os dados; para recarregar do zero, apague o volume `pgr_postgres_data`.
