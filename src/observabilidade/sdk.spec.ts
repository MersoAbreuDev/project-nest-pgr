import { context, propagation, trace } from '@opentelemetry/api';
import { logs } from '@opentelemetry/api-logs';
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-http';
import { OTLPMetricExporter } from '@opentelemetry/exporter-metrics-otlp-http';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import type { ReadableSpan } from '@opentelemetry/sdk-trace-base';
import { TelemetriaConfig } from '../config/app.config';
import {
  desligarTelemetria,
  iniciarSdk,
  ligarTelemetria,
  VERSAO_SERVICO,
} from './sdk';

function exportadorFalso() {
  return {
    exportados: [] as unknown[],
    export(itens: unknown[], concluir: (resultado: { code: number }) => void) {
      this.exportados.push(...itens);
      concluir({ code: 0 });
    },
    forceFlush: () => Promise.resolve(),
    shutdown: () => Promise.resolve(),
  };
}

jest.mock('@opentelemetry/exporter-trace-otlp-http', () => ({
  OTLPTraceExporter: jest.fn(() => exportadorFalso()),
}));
jest.mock('@opentelemetry/exporter-metrics-otlp-http', () => ({
  OTLPMetricExporter: jest.fn(() => exportadorFalso()),
}));
jest.mock('@opentelemetry/exporter-logs-otlp-http', () => ({
  OTLPLogExporter: jest.fn(() => exportadorFalso()),
}));

const CONFIG: TelemetriaConfig = {
  endpoint: 'http://coletor:4318',
  servico: 'pgr-api-teste',
  ambiente: 'teste',
  intervaloMetricasMs: 60000,
};

function exportadorDeSpans() {
  return jest.mocked(OTLPTraceExporter).mock.results[0].value as ReturnType<
    typeof exportadorFalso
  >;
}

describe('iniciarSdk', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('aponta os tres exportadores para o coletor', async () => {
    const sdk = iniciarSdk(CONFIG);

    expect(OTLPTraceExporter).toHaveBeenCalledWith({
      url: 'http://coletor:4318/v1/traces',
    });
    expect(OTLPMetricExporter).toHaveBeenCalledWith({
      url: 'http://coletor:4318/v1/metrics',
    });
    expect(OTLPLogExporter).toHaveBeenCalledWith({
      url: 'http://coletor:4318/v1/logs',
    });
    await sdk.desligar();
  });

  it('registra rastreamento, propagacao W3C e logs, com o recurso do servico', async () => {
    const sdk = iniciarSdk(CONFIG);
    const span = trace.getTracer('teste').startSpan('operacao');
    const cabecalhos: Record<string, string> = {};
    context.with(trace.setSpan(context.active(), span), () =>
      propagation.inject(context.active(), cabecalhos),
    );
    span.end();
    logs.getLogger('teste').emit({ body: 'registro' });

    expect(span.isRecording()).toBe(false);
    expect(cabecalhos.traceparent).toMatch(/^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/);

    await sdk.desligar();

    const [exportado] = exportadorDeSpans().exportados as ReadableSpan[];
    expect(exportado.name).toBe('operacao');
    expect(exportado.resource.attributes).toMatchObject({
      'service.name': 'pgr-api-teste',
      'service.version': VERSAO_SERVICO,
      'deployment.environment.name': 'teste',
    });
    const exportadorDeLogs = jest.mocked(OTLPLogExporter).mock.results[0]
      .value as ReturnType<typeof exportadorFalso>;
    expect(exportadorDeLogs.exportados).toHaveLength(1);
  });

  it('ao desligar, volta a nao registrar nada', async () => {
    const sdk = iniciarSdk(CONFIG);

    await sdk.desligar();

    expect(trace.getTracer('teste').startSpan('depois').isRecording()).toBe(
      false,
    );
  });
});

describe('ligarTelemetria', () => {
  afterEach(async () => {
    await desligarTelemetria();
    jest.clearAllMocks();
  });

  it('sem configuracao nao liga nada', () => {
    expect(ligarTelemetria(null)).toBe(false);
    expect(OTLPTraceExporter).not.toHaveBeenCalled();
  });

  it('liga uma unica vez, mesmo chamada de novo', () => {
    expect(ligarTelemetria(CONFIG)).toBe(true);
    expect(ligarTelemetria(CONFIG)).toBe(true);
    expect(ligarTelemetria(null)).toBe(true);

    expect(OTLPTraceExporter).toHaveBeenCalledTimes(1);
  });

  it('desligar sem nada ligado nao falha e permite ligar de novo', async () => {
    await expect(desligarTelemetria()).resolves.toBeUndefined();

    expect(ligarTelemetria(CONFIG)).toBe(true);
    await desligarTelemetria();
    expect(ligarTelemetria(CONFIG)).toBe(true);
    expect(OTLPTraceExporter).toHaveBeenCalledTimes(2);
  });
});
