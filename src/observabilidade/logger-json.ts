import { LoggerService } from '@nestjs/common';
import { isSpanContextValid, trace } from '@opentelemetry/api';
import pino, { DestinationStream, Logger as Pino } from 'pino';
import { contextoAtual } from './contexto-requisicao';
import { NOME_SERVICO } from './telemetria';

type NivelPino = 'trace' | 'debug' | 'info' | 'warn' | 'error' | 'fatal';

const TRECHO_DE_STACK = '\n    at ';

export function camposDeCorrelacao(): Record<string, string> {
  const campos: Record<string, string> = {};
  const contexto = contextoAtual();
  if (contexto) {
    campos.request_id = contexto.requestId;
  }
  const span = trace.getActiveSpan()?.spanContext();
  if (span && isSpanContextValid(span)) {
    campos.trace_id = span.traceId;
    campos.span_id = span.spanId;
  }
  return campos;
}

export function criarPino(nivel: string, destino?: DestinationStream): Pino {
  return pino(
    {
      level: nivel,
      base: { service: NOME_SERVICO },
      timestamp: pino.stdTimeFunctions.isoTime,
      formatters: { level: (rotulo) => ({ level: rotulo }) },
      mixin: camposDeCorrelacao,
    },
    destino,
  );
}

function interpretarParametros(parametros: unknown[]): {
  contexto?: string;
  stack?: string;
} {
  const textos = parametros.filter(
    (parametro): parametro is string => typeof parametro === 'string',
  );
  return {
    stack: textos.find((texto) => texto.includes(TRECHO_DE_STACK)),
    contexto: textos.findLast((texto) => !texto.includes(TRECHO_DE_STACK)),
  };
}

export class LoggerJson implements LoggerService {
  constructor(private readonly pino: Pino) {}

  log(mensagem: unknown, ...parametros: unknown[]): void {
    this.escrever('info', mensagem, parametros);
  }

  error(mensagem: unknown, ...parametros: unknown[]): void {
    this.escrever('error', mensagem, parametros);
  }

  warn(mensagem: unknown, ...parametros: unknown[]): void {
    this.escrever('warn', mensagem, parametros);
  }

  debug(mensagem: unknown, ...parametros: unknown[]): void {
    this.escrever('debug', mensagem, parametros);
  }

  verbose(mensagem: unknown, ...parametros: unknown[]): void {
    this.escrever('trace', mensagem, parametros);
  }

  fatal(mensagem: unknown, ...parametros: unknown[]): void {
    this.escrever('fatal', mensagem, parametros);
  }

  private escrever(
    nivel: NivelPino,
    mensagem: unknown,
    parametros: unknown[],
  ): void {
    const { contexto, stack } = interpretarParametros(parametros);
    const campos: Record<string, unknown> = {};
    if (contexto) {
      campos.context = contexto;
    }
    if (stack) {
      campos.stack = stack;
    }

    if (mensagem instanceof Error) {
      this.pino[nivel]({ ...campos, err: mensagem }, mensagem.message);
      return;
    }
    if (typeof mensagem === 'object' && mensagem !== null) {
      this.pino[nivel]({ ...campos, ...mensagem });
      return;
    }
    this.pino[nivel](campos, String(mensagem));
  }
}
