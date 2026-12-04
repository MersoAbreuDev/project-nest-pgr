import { context, trace } from '@opentelemetry/api';
import { criarContexto, executarComContexto } from './contexto-requisicao';
import { camposDeCorrelacao, criarPino, LoggerJson } from './logger-json';
import { OtelEmMemoria, ligarOtelEmMemoria } from './otel-teste';

function criarLogger(nivel = 'trace') {
  const linhas: string[] = [];
  const destino = {
    write: (linha: string) => {
      linhas.push(linha);
    },
  };
  const logger = new LoggerJson(criarPino(nivel, destino));
  const registros = () =>
    linhas.map((linha) => JSON.parse(linha) as Record<string, unknown>);
  return { logger, registros };
}

describe('LoggerJson', () => {
  it('escreve uma linha JSON com nivel textual, servico, hora e mensagem', () => {
    const { logger, registros } = criarLogger();

    logger.log('aplicacao iniciada');

    const [registro] = registros();
    expect(registro).toMatchObject({
      level: 'info',
      service: 'pgr-api',
      msg: 'aplicacao iniciada',
    });
    expect(new Date(registro.time as string).toString()).not.toBe(
      'Invalid Date',
    );
    expect(registro).not.toHaveProperty('pid');
    expect(registro).not.toHaveProperty('hostname');
  });

  it.each([
    ['log', 'info'],
    ['error', 'error'],
    ['warn', 'warn'],
    ['debug', 'debug'],
    ['verbose', 'trace'],
    ['fatal', 'fatal'],
  ] as const)('o metodo %s grava no nivel %s', (metodo, nivel) => {
    const { logger, registros } = criarLogger();

    logger[metodo]('mensagem');

    expect(registros()[0].level).toBe(nivel);
  });

  it('respeita o nivel minimo configurado', () => {
    const { logger, registros } = criarLogger('warn');

    logger.log('ignorada');
    logger.debug('ignorada');
    logger.warn('registrada');

    expect(registros()).toHaveLength(1);
    expect(registros()[0].msg).toBe('registrada');
  });

  it('usa o ultimo texto como contexto, como o Nest faz', () => {
    const { logger, registros } = criarLogger();

    logger.log('mensagem', 'DatabaseService');

    expect(registros()[0]).toMatchObject({
      msg: 'mensagem',
      context: 'DatabaseService',
    });
  });

  it('separa o stack do contexto nas chamadas de erro', () => {
    const { logger, registros } = criarLogger();
    const stack = 'Error: x\n    at funcao (arquivo.ts:1:1)';

    logger.error('falhou', stack, 'AllExceptionsFilter');

    expect(registros()[0]).toMatchObject({
      msg: 'falhou',
      stack,
      context: 'AllExceptionsFilter',
    });
  });

  it('ignora parametros que nao sao texto', () => {
    const { logger, registros } = criarLogger();

    logger.error('falhou', undefined, 'Contexto');

    const [registro] = registros();
    expect(registro.context).toBe('Contexto');
    expect(registro).not.toHaveProperty('stack');
  });

  it('nao inclui contexto nem stack quando nao informados', () => {
    const { logger, registros } = criarLogger();

    logger.log('simples');

    expect(registros()[0]).not.toHaveProperty('context');
    expect(registros()[0]).not.toHaveProperty('stack');
  });

  it('espalha os campos de uma mensagem objeto, mantendo-os pesquisaveis', () => {
    const { logger, registros } = criarLogger();

    logger.log(
      { msg: 'requisicao concluida', status: 200, duracao_ms: 3 },
      'Http',
    );

    expect(registros()[0]).toMatchObject({
      msg: 'requisicao concluida',
      status: 200,
      duracao_ms: 3,
      context: 'Http',
    });
  });

  it('serializa um Error com mensagem e detalhes do erro', () => {
    const { logger, registros } = criarLogger();

    logger.error(new Error('explodiu'), 'Contexto');

    const [registro] = registros();
    expect(registro.msg).toBe('explodiu');
    expect(registro.err).toMatchObject({
      type: 'Error',
      message: 'explodiu',
    });
    expect(registro.context).toBe('Contexto');
  });

  it('converte outros valores em texto', () => {
    const { logger, registros } = criarLogger();

    logger.log(42);
    logger.log(null);

    expect(registros().map((registro) => registro.msg)).toEqual(['42', 'null']);
  });

  it('inclui o request id quando ha requisicao em andamento', () => {
    const { logger, registros } = criarLogger();

    executarComContexto(criarContexto('req-77'), () => logger.log('dentro'));
    logger.log('fora');

    expect(registros()[0].request_id).toBe('req-77');
    expect(registros()[1]).not.toHaveProperty('request_id');
  });

  describe('correlacao com rastreamento', () => {
    let otel: OtelEmMemoria;

    beforeEach(() => {
      otel = ligarOtelEmMemoria();
    });

    afterEach(async () => {
      await otel.desligar();
    });

    it('inclui trace_id e span_id do span ativo', () => {
      const { logger, registros } = criarLogger();
      const span = trace.getTracer('teste').startSpan('operacao');

      context.with(trace.setSpan(context.active(), span), () =>
        logger.log('dentro do span'),
      );
      span.end();

      const { traceId, spanId } = span.spanContext();
      expect(registros()[0]).toMatchObject({
        trace_id: traceId,
        span_id: spanId,
      });
    });

    it('nao inclui ids de rastreamento sem span ativo', () => {
      expect(camposDeCorrelacao()).toEqual({});
    });
  });
});
