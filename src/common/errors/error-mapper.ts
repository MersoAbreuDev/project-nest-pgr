import { HttpException } from '@nestjs/common';
import { classifyDatabaseError, DatabaseErrorKind } from './database-error';
import { caminhoDeRotaComoLegado } from '../texto/caminho-como-legado';
import { detalheParaStatus, tituloParaStatus } from './error-messages';
import type {
  ErroDeDominio,
  ErroPadrao,
  MappedError,
  RequestInfo,
} from './error.types';

export type { ErrorBody, MappedError, RequestInfo } from './error.types';

const ERROS_DE_BANCO: Readonly<Record<DatabaseErrorKind, MappedError>> = {
  indisponivel: {
    status: 500,
    body: {
      erro: 'Banco de dados indisponível',
      detalhe:
        'Não foi possível acessar o banco de dados no momento. Tente novamente em instantes.',
    },
  },
  timeout: {
    status: 500,
    body: {
      erro: 'Consulta demorou demais',
      detalhe:
        'A consulta excedeu o tempo limite. Tente novamente em instantes.',
    },
  },
  parametro: {
    status: 400,
    body: {
      erro: 'Parâmetro inválido',
      detalhe:
        'Algum valor informado não é válido. Confira os parâmetros e tente novamente.',
    },
  },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isErroDeDominio(value: unknown): value is ErroDeDominio {
  return isRecord(value) && typeof value.erro === 'string';
}

function extractHttpStatus(error: unknown): number | null {
  if (!isRecord(error)) {
    return null;
  }
  const candidate = error.statusCode ?? error.status;
  return typeof candidate === 'number' &&
    Number.isInteger(candidate) &&
    candidate >= 400 &&
    candidate <= 599
    ? candidate
    : null;
}

function extractMessages(message: unknown): string[] {
  if (!Array.isArray(message)) {
    return [];
  }
  return message.filter((item): item is string => typeof item === 'string');
}

function mapStatus(
  status: number,
  request: RequestInfo,
  mensagens: string[],
): MappedError {
  if (status === 405 || (status === 404 && request.method !== 'GET')) {
    return {
      status: 405,
      body: { erro: 'Método não permitido', metodo_recebido: request.method },
    };
  }

  if (status === 404) {
    return {
      status: 404,
      body: {
        erro: 'Rota não encontrada',
        caminho: caminhoDeRotaComoLegado(request.originalUrl ?? request.path),
      },
    };
  }

  const body: ErroPadrao = {
    erro: tituloParaStatus(status),
    detalhe: detalheParaStatus(status),
  };
  if (mensagens.length > 0) {
    body.mensagens = mensagens;
  }
  return { status, body };
}

function mapHttpException(
  exception: HttpException,
  request: RequestInfo,
): MappedError {
  const status = exception.getStatus();
  const response = exception.getResponse();

  if (isErroDeDominio(response)) {
    return { status, body: response };
  }

  if (isRecord(response)) {
    return mapStatus(status, request, extractMessages(response.message));
  }

  return mapStatus(status, request, []);
}

export function mapException(
  exception: unknown,
  request: RequestInfo,
): MappedError {
  if (exception instanceof HttpException) {
    return mapHttpException(exception, request);
  }

  const status = extractHttpStatus(exception);
  if (status !== null) {
    return mapStatus(status, request, []);
  }

  const kind = classifyDatabaseError(exception);
  if (kind !== null) {
    const { status, body } = ERROS_DE_BANCO[kind];
    return { status, body: { ...body } };
  }

  return mapStatus(500, request, []);
}
