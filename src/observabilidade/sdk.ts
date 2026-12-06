import { context, metrics, propagation, trace } from '@opentelemetry/api';
import { logs } from '@opentelemetry/api-logs';
import { AsyncLocalStorageContextManager } from '@opentelemetry/context-async-hooks';
import { W3CTraceContextPropagator } from '@opentelemetry/core';
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-http';
import { OTLPMetricExporter } from '@opentelemetry/exporter-metrics-otlp-http';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { resourceFromAttributes } from '@opentelemetry/resources';
import {
  BatchLogRecordProcessor,
  LoggerProvider,
} from '@opentelemetry/sdk-logs';
import {
  MeterProvider,
  PeriodicExportingMetricReader,
} from '@opentelemetry/sdk-metrics';
import {
  BasicTracerProvider,
  BatchSpanProcessor,
} from '@opentelemetry/sdk-trace-base';
import { TelemetriaConfig } from '../config/app.config';

export const VERSAO_SERVICO = '1.0.0';

export interface SdkTelemetria {
  desligar(): Promise<void>;
}

let sdkAtivo: SdkTelemetria | null = null;

export function iniciarSdk(config: TelemetriaConfig): SdkTelemetria {
  const resource = resourceFromAttributes({
    'service.name': config.servico,
    'service.version': VERSAO_SERVICO,
    'deployment.environment.name': config.ambiente,
  });

  const gerenciador = new AsyncLocalStorageContextManager().enable();
  context.setGlobalContextManager(gerenciador);
  propagation.setGlobalPropagator(new W3CTraceContextPropagator());

  const rastreamento = new BasicTracerProvider({
    resource,
    spanProcessors: [
      new BatchSpanProcessor(
        new OTLPTraceExporter({ url: `${config.endpoint}/v1/traces` }),
      ),
    ],
  });
  trace.setGlobalTracerProvider(rastreamento);

  const metricas = new MeterProvider({
    resource,
    readers: [
      new PeriodicExportingMetricReader({
        exporter: new OTLPMetricExporter({
          url: `${config.endpoint}/v1/metrics`,
        }),
        exportIntervalMillis: config.intervaloMetricasMs,
      }),
    ],
  });
  metrics.setGlobalMeterProvider(metricas);

  const registros = new LoggerProvider({
    resource,
    processors: [
      new BatchLogRecordProcessor({
        exporter: new OTLPLogExporter({ url: `${config.endpoint}/v1/logs` }),
      }),
    ],
  });
  logs.setGlobalLoggerProvider(registros);

  return {
    desligar: async () => {
      await Promise.allSettled([
        rastreamento.shutdown(),
        metricas.shutdown(),
        registros.shutdown(),
      ]);
      trace.disable();
      metrics.disable();
      logs.disable();
      propagation.disable();
      context.disable();
    },
  };
}

export function ligarTelemetria(config: TelemetriaConfig | null): boolean {
  if (config === null || sdkAtivo !== null) {
    return sdkAtivo !== null;
  }
  sdkAtivo = iniciarSdk(config);
  return true;
}

export async function desligarTelemetria(): Promise<void> {
  const sdk = sdkAtivo;
  sdkAtivo = null;
  await sdk?.desligar();
}
