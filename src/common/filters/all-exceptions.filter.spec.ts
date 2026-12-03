import {
  ArgumentsHost,
  BadRequestException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { AllExceptionsFilter } from './all-exceptions.filter';

function criarHost(
  request: { method: string; path: string },
  headersSent = false,
) {
  const json = jest.fn();
  const response = {
    headersSent,
    status: jest.fn().mockReturnThis(),
    json,
  };
  const host = {
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => response,
    }),
  } as unknown as ArgumentsHost;

  return { host, response, json };
}

describe('AllExceptionsFilter', () => {
  let filter: AllExceptionsFilter;
  let loggerError: jest.SpyInstance;

  beforeEach(() => {
    filter = new AllExceptionsFilter();
    loggerError = jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('responde com o status e o corpo mapeados', () => {
    const { host, response, json } = criarHost({ method: 'GET', path: '/x' });

    filter.catch(new NotFoundException(), host);

    expect(response.status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith({
      erro: 'Rota não encontrada',
      caminho: '/x',
    });
  });

  it('nao registra log de erro para respostas 4xx', () => {
    const { host } = criarHost({ method: 'GET', path: '/x' });

    filter.catch(new BadRequestException(), host);

    expect(loggerError).not.toHaveBeenCalled();
  });

  it('registra log com a causa real e o stack para respostas 5xx', () => {
    const { host, response, json } = criarHost({
      method: 'GET',
      path: '/api/piaps',
    });
    const erro = new Error('relation "piap" does not exist');

    filter.catch(erro, host);

    expect(loggerError).toHaveBeenCalledWith(
      'GET /api/piaps -> 500: relation "piap" does not exist',
      erro.stack,
    );
    expect(response.status).toHaveBeenCalledWith(500);
    expect(JSON.stringify(json.mock.calls[0][0])).not.toContain('piap');
  });

  it('usa o codigo no log quando a mensagem do erro e vazia', () => {
    const { host } = criarHost({ method: 'GET', path: '/health' });
    const erro = Object.assign(new Error(''), { code: 'ECONNREFUSED' });

    filter.catch(erro, host);

    expect(loggerError).toHaveBeenCalledWith(
      'GET /health -> 500: ECONNREFUSED',
      erro.stack,
    );
  });

  it('usa o nome do erro no log quando nao ha mensagem nem codigo', () => {
    const { host } = criarHost({ method: 'GET', path: '/x' });
    const erro = new TypeError('');

    filter.catch(erro, host);

    expect(loggerError).toHaveBeenCalledWith(
      'GET /x -> 500: TypeError',
      erro.stack,
    );
  });

  it('registra log mesmo quando o valor lancado nao e um Error', () => {
    const { host, response } = criarHost({ method: 'GET', path: '/x' });

    filter.catch('falha em texto puro', host);

    expect(loggerError).toHaveBeenCalledWith(
      'GET /x -> 500: falha em texto puro',
      undefined,
    );
    expect(response.status).toHaveBeenCalledWith(500);
  });

  it('nao tenta responder quando os headers ja foram enviados', () => {
    const { host, response, json } = criarHost(
      { method: 'GET', path: '/x' },
      true,
    );

    filter.catch(new Error('falha no meio do envio'), host);

    expect(loggerError).toHaveBeenCalled();
    expect(response.status).not.toHaveBeenCalled();
    expect(json).not.toHaveBeenCalled();
  });

  it('responde 405 para metodo diferente de GET', () => {
    const { host, response, json } = criarHost({
      method: 'POST',
      path: '/health',
    });

    filter.catch(new NotFoundException(), host);

    expect(response.status).toHaveBeenCalledWith(405);
    expect(json).toHaveBeenCalledWith({
      erro: 'Método não permitido',
      metodo_recebido: 'POST',
    });
  });
});
