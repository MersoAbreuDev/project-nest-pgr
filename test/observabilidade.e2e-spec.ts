import { INestApplication, Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { SpanKind } from '@opentelemetry/api';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import {
  OtelEmMemoria,
  ligarOtelEmMemoria,
} from '../src/observabilidade/otel-teste';

const mockPool = {
  on: jest.fn(),
  query: jest.fn(),
  end: jest.fn().mockResolvedValue(undefined),
  totalCount: 3,
  idleCount: 2,
  waitingCount: 0,
};

jest.mock('pg', () => ({
  Pool: jest.fn().mockImplementation(() => mockPool),
}));

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function registrosHttp(log: jest.SpyInstance): Record<string, unknown>[] {
  return log.mock.calls
    .map(([mensagem]) => mensagem as Record<string, unknown>)
    .filter((mensagem) => mensagem?.msg === 'requisicao concluida');
}

describe('Observabilidade (integracao)', () => {
  let app: INestApplication;
  let otel: OtelEmMemoria;
  let log: jest.SpyInstance;

  beforeAll(async () => {
    otel = ligarOtelEmMemoria();

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();
  });

  beforeEach(() => {
    mockPool.query.mockReset();
    mockPool.query.mockResolvedValue({ rows: [{ ok: 1 }] });
    log = jest.spyOn(Logger.prototype, 'log').mockImplementation();
  });

  afterEach(() => {
    log.mockRestore();
  });

  afterAll(async () => {
    await app.close();
    await otel.desligar();
  });

  it('gera um request id e o devolve no cabecalho', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);

    expect(res.headers['x-request-id']).toMatch(UUID);
  });

  it('reaproveita o request id enviado pelo cliente', async () => {
    const res = await request(app.getHttpServer())
      .get('/health')
      .set('x-request-id', 'cliente-abc-1')
      .expect(200);

    expect(res.headers['x-request-id']).toBe('cliente-abc-1');
  });

  it('descarta request id malformado', async () => {
    const res = await request(app.getHttpServer())
      .get('/health')
      .set('x-request-id', 'abc def')
      .expect(200);

    expect(res.headers['x-request-id']).toMatch(UUID);
  });

  it.each([
    ['rota inexistente', 'get', '/nao-existe', 404],
    ['raiz', 'get', '/', 404],
    ['metodo nao permitido', 'post', '/health', 405],
  ] as const)(
    'o request id tambem acompanha respostas de erro: %s',
    async (_descricao, metodo, caminho, status) => {
      const res = await request(app.getHttpServer())
        [metodo](caminho)
        .expect(status);

      expect(res.headers['x-request-id']).toMatch(UUID);
    },
  );

  it('registra um log de acesso por requisicao com rota, status e consultas', async () => {
    mockPool.query.mockResolvedValue({ rows: [] });

    await request(app.getHttpServer())
      .get('/api/escalonamentos?nivelOrigem=N1')
      .set('x-request-id', 'rastreio-1')
      .expect(200);

    const registros = registrosHttp(log);
    expect(registros).toHaveLength(1);
    expect(registros[0]).toMatchObject({
      msg: 'requisicao concluida',
      metodo: 'GET',
      rota: '/api/escalonamentos',
      caminho: '/api/escalonamentos',
      status: 200,
      consultas_sql: 1,
    });
  });

  it('nao grava a query string nem valores de filtro no log', async () => {
    mockPool.query.mockResolvedValue({ rows: [] });

    await request(app.getHttpServer())
      .get('/api/escalonamentos?nivelOrigem=N1&segredo=valor-sensivel')
      .expect(200);

    expect(JSON.stringify(registrosHttp(log))).not.toContain('valor-sensivel');
  });

  it('classifica rota desconhecida com rotulo fixo no log', async () => {
    await request(app.getHttpServer()).get('/qualquer/coisa').expect(404);

    expect(registrosHttp(log)[0]).toMatchObject({
      rota: 'desconhecida',
      status: 404,
      consultas_sql: 0,
    });
  });

  it('consultas_sql da resposta reflete o que a requisicao realmente executou', async () => {
    mockPool.query.mockResolvedValue({ rows: [] });

    const res = await request(app.getHttpServer())
      .get('/api/escalonamentos')
      .expect(200);

    expect(res.body.consultas_sql).toBe(1);
    expect(mockPool.query).toHaveBeenCalledTimes(1);
  });

  it('cada requisicao conta apenas as proprias consultas, mesmo em paralelo', async () => {
    mockPool.query.mockResolvedValue({ rows: [] });

    const respostas = await Promise.all(
      Array.from({ length: 8 }, () =>
        request(app.getHttpServer()).get('/api/escalonamentos').expect(200),
      ),
    );

    expect(respostas.map((res) => res.body.consultas_sql)).toEqual(
      Array(8).fill(1),
    );
  });

  it('cria um span de banco com a consulta parametrizada e sem valores', async () => {
    mockPool.query.mockResolvedValue({ rows: [] });

    await request(app.getHttpServer())
      .get('/api/escalonamentos?nivelOrigem=N2')
      .expect(200);

    const span = otel
      .spans()
      .filter((s) => s.name === 'db escalonamentos.listar')
      .at(-1);
    expect(span).toBeDefined();
    expect(span?.kind).toBe(SpanKind.CLIENT);
    expect(span?.attributes['db.query.text']).toEqual(
      expect.stringContaining('nivel_origem = $1'),
    );
    expect(JSON.stringify(span?.attributes)).not.toContain('N2');
  });

  it('publica a duracao das requisicoes por rota e status', async () => {
    await request(app.getHttpServer()).get('/health').expect(200);

    const metricas = await otel.metricas();
    const duracao = metricas.find(
      (m) => m.descriptor.name === 'pgr.http.request.duration',
    );
    const pontos = duracao?.dataPoints.map((ponto) => ponto.attributes);

    expect(pontos).toEqual(
      expect.arrayContaining([
        {
          'http.request.method': 'GET',
          'http.route': '/health',
          'http.response.status_code': 200,
        },
      ]),
    );
  });

  it('expoe o estado do pool como metrica', async () => {
    const metricas = await otel.metricas();
    const pool = metricas.find(
      (m) => m.descriptor.name === 'pgr.db.pool.connections',
    );
    const porEstado = Object.fromEntries(
      (pool?.dataPoints ?? []).map((ponto) => [
        ponto.attributes.state,
        ponto.value,
      ]),
    );

    expect(porEstado).toEqual({ total: 3, idle: 2, waiting: 0 });
  });
});
