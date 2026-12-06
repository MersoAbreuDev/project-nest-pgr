import { ROOT_CONTEXT, trace, TraceFlags } from '@opentelemetry/api';
import { logs, SeverityNumber } from '@opentelemetry/api-logs';
import type { AnyValue, AnyValueMap, LogRecord } from '@opentelemetry/api-logs';
import pino, { DestinationStream } from 'pino';
import { Writable } from 'node:stream';
import { NOME_SERVICO } from './telemetria';

const SEVERIDADE: Record<string, SeverityNumber> = {
  trace: SeverityNumber.TRACE,
  debug: SeverityNumber.DEBUG,
  info: SeverityNumber.INFO,
  warn: SeverityNumber.WARN,
  error: SeverityNumber.ERROR,
  fatal: SeverityNumber.FATAL,
};

const CAMPOS_DO_REGISTRO = new Set([
  'level',
  'time',
  'msg',
  'trace_id',
  'span_id',
]);

function atributosDe(linha: Record<string, unknown>): AnyValueMap {
  const atributos: AnyValueMap = {};
  for (const [nome, valor] of Object.entries(linha)) {
    if (CAMPOS_DO_REGISTRO.has(nome) || valor === null) {
      continue;
    }
    atributos[nome] =
      typeof valor === 'object' ? JSON.stringify(valor) : (valor as AnyValue);
  }
  return atributos;
}

function contextoDoRastreio(linha: Record<string, unknown>) {
  const { trace_id: traceId, span_id: spanId } = linha;
  if (typeof traceId !== 'string' || typeof spanId !== 'string') {
    return undefined;
  }
  return trace.setSpanContext(ROOT_CONTEXT, {
    traceId,
    spanId,
    traceFlags: TraceFlags.SAMPLED,
  });
}

export function converterLinha(texto: string): LogRecord | null {
  let linha: unknown;
  try {
    linha = JSON.parse(texto);
  } catch {
    return null;
  }
  if (typeof linha !== 'object' || linha === null) {
    return null;
  }

  const registro = linha as Record<string, unknown>;
  const nivel = String(registro.level);
  const momento = Date.parse(String(registro.time));

  return {
    severityNumber: SEVERIDADE[nivel] ?? SeverityNumber.UNSPECIFIED,
    severityText: nivel.toUpperCase(),
    body: typeof registro.msg === 'string' ? registro.msg : '',
    attributes: atributosDe(registro),
    timestamp: Number.isNaN(momento) ? undefined : momento,
    context: contextoDoRastreio(registro),
  };
}

export class DestinoOtel extends Writable {
  _write(
    pedaco: Buffer | string,
    _codificacao: BufferEncoding,
    concluir: (erro?: Error | null) => void,
  ): void {
    const registro = converterLinha(pedaco.toString());
    if (registro !== null) {
      logs.getLogger(NOME_SERVICO).emit(registro);
    }
    concluir();
  }
}

export function destinoComOtel(saida: DestinationStream): DestinationStream {
  return pino.multistream([
    { level: 'trace', stream: saida },
    { level: 'trace', stream: new DestinoOtel() },
  ]);
}
