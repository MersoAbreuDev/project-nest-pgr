import { Logger } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { EventEmitter } from 'node:events';
import { contextoAtual, registrarConsulta } from './contexto-requisicao';
import { HistoricoStatus } from '../status/historico-status';
import {
  CABECALHO_REQUEST_ID,
  CAMINHO_CURINGA,
  RequisicaoMiddleware,
  ROTA_DESCONHECIDA,
} from './requisicao.middleware';
import { Telemetria } from './telemetria';

function criarCenario(
  opcoes: {
    cabecalhos?: Record<string, unknown>;
    rota?: string;
    status?: number;
    metodo?: string;
  } = {},
) {
  const registrarRequisicao = jest.fn();
  const registrarHistorico = jest.fn();
  const concluirRastreio = jest.fn();
  const executarRastreio = jest.fn(<T>(funcao: () => T): T => funcao());
  const iniciarRequisicao = jest.fn(() => ({
    executar: executarRastreio,
    concluir: concluirRastreio,
  }));
  const middleware = new RequisicaoMiddleware(
    { registrarRequisicao, iniciarRequisicao } as unknown as Telemetria,
    { registrar: registrarHistorico } as unknown as HistoricoStatus,
  );

  const req = {
    headers: opcoes.cabecalhos ?? {},
    method: opcoes.metodo ?? 'GET',
    path: '/api/escalonamentos',
    route: opcoes.rota ? { path: opcoes.rota } : undefined,
  } as unknown as Request;

  const res = Object.assign(new EventEmitter(), {
    statusCode: opcoes.status ?? 200,
    setHeader: jest.fn(),
  }) as unknown as Response;

  return {
    middleware,
    req,
    res,
    registrarRequisicao,
    registrarHistorico,
    iniciarRequisicao,
    executarRastreio,
    concluirRastreio,
  };
}

describe('RequisicaoMiddleware', () => {
  let log: jest.SpyInstance;
  let debug: jest.SpyInstance;

  beforeEach(() => {
    log = jest.spyOn(Logger.prototype, 'log').mockImplementation();
    debug = jest.spyOn(Logger.prototype, 'debug').mockImplementation();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('devolve o request id no cabecalho de resposta e segue o fluxo', () => {
    const { middleware, req, res } = criarCenario();
    const next = jest.fn();

    middleware.use(req, res, next as NextFunction);

    expect(res.setHeader).toHaveBeenCalledWith(
      CABECALHO_REQUEST_ID,
      expect.stringMatching(/^[0-9a-f-]{36}$/),
    );
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('reaproveita o request id enviado pelo cliente', () => {
    const { middleware, req, res } = criarCenario({
      cabecalhos: { [CABECALHO_REQUEST_ID]: 'cliente-1' },
    });

    middleware.use(req, res, jest.fn());

    expect(res.setHeader).toHaveBeenCalledWith(
      CABECALHO_REQUEST_ID,
      'cliente-1',
    );
  });

  it('executa o restante da requisicao dentro do contexto com o mesmo id', () => {
    const { middleware, req, res } = criarCenario({
      cabecalhos: { [CABECALHO_REQUEST_ID]: 'cliente-2' },
    });
    let idVisto: string | undefined;

    middleware.use(req, res, (() => {
      idVisto = contextoAtual()?.requestId;
    }) as NextFunction);

    expect(idVisto).toBe('cliente-2');
  });

  it('ao concluir, registra metrica e log com rota, status, duracao e consultas', () => {
    const { middleware, req, res, registrarRequisicao } = criarCenario({
      rota: '/api/escalonamentos',
      status: 200,
    });

    middleware.use(req, res, (() => {
      registrarConsulta(4);
    }) as NextFunction);
    res.emit('finish');

    expect(registrarRequisicao).toHaveBeenCalledWith({
      metodo: 'GET',
      rota: '/api/escalonamentos',
      status: 200,
      duracaoMs: expect.any(Number),
      consultas: 1,
    });
    expect(log).toHaveBeenCalledWith({
      msg: 'requisicao concluida',
      metodo: 'GET',
      rota: '/api/escalonamentos',
      caminho: '/api/escalonamentos',
      status: 200,
      duracao_ms: expect.any(Number),
      consultas_sql: 1,
      tempo_banco_ms: 4,
    });
  });

  it('registra a sonda de saude bem-sucedida apenas em nivel debug, mantendo a metrica', () => {
    const { middleware, req, res, registrarRequisicao } = criarCenario({
      rota: '/health',
      status: 200,
    });

    middleware.use(req, res, jest.fn());
    res.emit('finish');

    expect(debug).toHaveBeenCalledTimes(1);
    expect(log).not.toHaveBeenCalled();
    expect(registrarRequisicao).toHaveBeenCalledTimes(1);
  });

  it('registra a sonda de saude com falha em nivel normal', () => {
    const { middleware, req, res } = criarCenario({
      rota: '/health',
      status: 500,
    });

    middleware.use(req, res, jest.fn());
    res.emit('finish');

    expect(log).toHaveBeenCalledTimes(1);
    expect(debug).not.toHaveBeenCalled();
  });

  it('usa um rotulo fixo quando nenhuma rota foi encontrada', () => {
    const { middleware, req, res, registrarRequisicao } = criarCenario({
      status: 404,
    });

    middleware.use(req, res, jest.fn());
    res.emit('finish');

    expect(registrarRequisicao).toHaveBeenCalledWith(
      expect.objectContaining({ rota: ROTA_DESCONHECIDA, status: 404 }),
    );
  });

  it('trata o curinga do proprio middleware como rota desconhecida', () => {
    const { middleware, req, res, registrarRequisicao } = criarCenario({
      rota: `/${CAMINHO_CURINGA}`,
      status: 404,
    });

    middleware.use(req, res, jest.fn());
    res.emit('finish');

    expect(registrarRequisicao).toHaveBeenCalledWith(
      expect.objectContaining({ rota: ROTA_DESCONHECIDA }),
    );
  });

  it('alimenta o historico da pagina de status com status e duracao', () => {
    const { middleware, req, res, registrarHistorico } = criarCenario({
      rota: '/api/piaps',
      status: 500,
    });

    middleware.use(req, res, jest.fn());
    res.emit('finish');

    expect(registrarHistorico).toHaveBeenCalledWith({
      status: 500,
      duracaoMs: expect.any(Number),
    });
  });

  it.each(['/status', '/visualizar'])(
    'nao conta no historico a pagina %s',
    (rota) => {
      const { middleware, req, res, registrarHistorico, registrarRequisicao } =
        criarCenario({ rota, status: 200 });

      middleware.use(req, res, jest.fn());
      res.emit('finish');

      expect(registrarHistorico).not.toHaveBeenCalled();
      expect(registrarRequisicao).toHaveBeenCalledTimes(1);
    },
  );

  it('abre o rastreio da requisicao com metodo, caminho e cabecalhos', () => {
    const { middleware, req, res, iniciarRequisicao, executarRastreio } =
      criarCenario({ cabecalhos: { traceparent: 'abc' } });
    const next = jest.fn();

    middleware.use(req, res, next as NextFunction);

    expect(iniciarRequisicao).toHaveBeenCalledWith(
      'GET',
      '/api/escalonamentos',
      { traceparent: 'abc' },
    );
    expect(executarRastreio).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('fecha o rastreio com a rota e o status depois de registrar o log', () => {
    const { middleware, req, res, concluirRastreio, executarRastreio } =
      criarCenario({ rota: '/api/piaps', status: 503 });

    middleware.use(req, res, jest.fn());
    expect(concluirRastreio).not.toHaveBeenCalled();
    res.emit('finish');

    expect(executarRastreio).toHaveBeenCalledTimes(2);
    expect(concluirRastreio).toHaveBeenCalledWith('/api/piaps', 503);
    expect(log.mock.invocationCallOrder[0]).toBeLessThan(
      concluirRastreio.mock.invocationCallOrder[0],
    );
  });

  it('nao registra nada antes da resposta terminar', () => {
    const { middleware, req, res, registrarRequisicao, registrarHistorico } =
      criarCenario();

    middleware.use(req, res, jest.fn());

    expect(registrarRequisicao).not.toHaveBeenCalled();
    expect(registrarHistorico).not.toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
  });
});
