import { SpanKind, SpanStatusCode } from '@opentelemetry/api';
import { MetricData } from '@opentelemetry/sdk-metrics';
import { criarContexto, executarComContexto } from './contexto-requisicao';
import { OtelEmMemoria, ligarOtelEmMemoria } from './otel-teste';
import { operacaoSql, Telemetria } from './telemetria';

function metrica(metricas: MetricData[], nome: string): MetricData {
  const encontrada = metricas.find((m) => m.descriptor.name === nome);
  if (!encontrada) {
    throw new Error(`metrica ausente: ${nome}`);
  }
  return encontrada;
}

describe('operacaoSql', () => {
  it.each([
    ['SELECT 1', 'SELECT'],
    ['  select * from x', 'SELECT'],
    ['\nEXPLAIN SELECT 1', 'EXPLAIN'],
    ['WITH a AS (SELECT 1) SELECT * FROM a', 'WITH'],
  ])('%j vira %s', (texto, esperado) => {
    expect(operacaoSql(texto)).toBe(esperado);
  });
});

describe('Telemetria', () => {
  let otel: OtelEmMemoria;
  let telemetria: Telemetria;

  beforeEach(() => {
    otel = ligarOtelEmMemoria();
    telemetria = new Telemetria();
  });

  afterEach(async () => {
    await otel.desligar();
  });

  describe('medirConsulta', () => {
    it('devolve o resultado da consulta', async () => {
      const resultado = await telemetria.medirConsulta(
        'teste.ok',
        'SELECT 1',
        async () => ({ rows: [1] }),
      );

      expect(resultado).toEqual({ rows: [1] });
    });

    it('cria um span de cliente com atributos de banco, sem valores de parametros', async () => {
      await telemetria.medirConsulta(
        'escalonamentos.listar',
        'SELECT * FROM escalonamento WHERE nivel_origem = $1',
        async () => 'ok',
      );

      const [span] = otel.spans();
      expect(span.name).toBe('db escalonamentos.listar');
      expect(span.kind).toBe(SpanKind.CLIENT);
      expect(span.status.code).toBe(SpanStatusCode.UNSET);
      expect(span.attributes).toMatchObject({
        'db.system.name': 'postgresql',
        'db.operation.name': 'SELECT',
        'pgr.db.query.name': 'escalonamentos.listar',
        'db.query.text': 'SELECT * FROM escalonamento WHERE nivel_origem = $1',
      });
    });

    it('marca o span como erro, registra a excecao e repassa a falha', async () => {
      const falha = new Error('banco caiu');

      await expect(
        telemetria.medirConsulta('teste.erro', 'SELECT 1', () =>
          Promise.reject(falha),
        ),
      ).rejects.toBe(falha);

      const [span] = otel.spans();
      expect(span.status.code).toBe(SpanStatusCode.ERROR);
      expect(span.events.map((evento) => evento.name)).toContain('exception');

      const erros = metrica(await otel.metricas(), 'pgr.db.query.errors');
      expect(erros.dataPoints[0].value).toBe(1);
    });

    it('registra excecao que nao e Error como texto', async () => {
      await expect(
        telemetria.medirConsulta('teste.texto', 'SELECT 1', () =>
          Promise.reject('falha em texto'),
        ),
      ).rejects.toBe('falha em texto');

      const [span] = otel.spans();
      expect(span.events[0].attributes?.['exception.message']).toBe(
        'falha em texto',
      );
    });

    it('registra a duracao da consulta com o nome como atributo', async () => {
      await telemetria.medirConsulta(
        'teste.duracao',
        'SELECT 1',
        async () => 1,
      );

      const duracao = metrica(await otel.metricas(), 'pgr.db.query.duration');
      expect(duracao.dataPoints).toHaveLength(1);
      expect(duracao.dataPoints[0].attributes).toMatchObject({
        'pgr.db.query.name': 'teste.duracao',
        'db.operation.name': 'SELECT',
      });
    });

    it('contabiliza a consulta na requisicao em andamento, inclusive quando falha', async () => {
      const contexto = criarContexto('req-1');

      await executarComContexto(contexto, async () => {
        await telemetria.medirConsulta('a', 'SELECT 1', async () => 1);
        await telemetria
          .medirConsulta('b', 'SELECT 2', () => Promise.reject(new Error('x')))
          .catch(() => undefined);
      });

      expect(contexto.consultas).toBe(2);
      expect(contexto.tempoBancoMs).toBeGreaterThanOrEqual(0);
    });
  });

  describe('registrarRequisicao', () => {
    it('grava duracao por metodo, rota e status, e consultas por rota', async () => {
      telemetria.registrarRequisicao({
        metodo: 'GET',
        rota: '/api/escalonamentos',
        status: 200,
        duracaoMs: 12,
        consultas: 1,
      });

      const metricas = await otel.metricas();
      const duracao = metrica(metricas, 'pgr.http.request.duration');
      expect(duracao.dataPoints[0].attributes).toEqual({
        'http.request.method': 'GET',
        'http.route': '/api/escalonamentos',
        'http.response.status_code': 200,
      });

      const consultas = metrica(metricas, 'pgr.http.request.db_queries');
      expect(consultas.dataPoints[0].attributes).toEqual({
        'http.route': '/api/escalonamentos',
      });
    });
  });

  describe('observarPool', () => {
    it('publica total, ociosas e aguardando como estados de um mesmo indicador', async () => {
      telemetria.observarPool(() => ({ total: 5, ocioso: 3, aguardando: 2 }));

      const pool = metrica(await otel.metricas(), 'pgr.db.pool.connections');
      const porEstado = Object.fromEntries(
        pool.dataPoints.map((ponto) => [ponto.attributes.state, ponto.value]),
      );

      expect(porEstado).toEqual({ total: 5, idle: 3, waiting: 2 });
    });
  });

  it('funciona sem SDK configurado (API sem efeito)', async () => {
    await otel.desligar();
    const semSdk = new Telemetria();

    await expect(
      semSdk.medirConsulta('sem.sdk', 'SELECT 1', async () => 'ok'),
    ).resolves.toBe('ok');
    expect(() =>
      semSdk.registrarRequisicao({
        metodo: 'GET',
        rota: '/x',
        status: 200,
        duracaoMs: 1,
        consultas: 0,
      }),
    ).not.toThrow();
    expect(() =>
      semSdk.observarPool(() => ({ total: 0, ocioso: 0, aguardando: 0 })),
    ).not.toThrow();
  });
});
