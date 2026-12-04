import { context, metrics, trace } from '@opentelemetry/api';
import { AsyncLocalStorageContextManager } from '@opentelemetry/context-async-hooks';
import {
  MeterProvider,
  MetricData,
  MetricReader,
} from '@opentelemetry/sdk-metrics';
import {
  BasicTracerProvider,
  InMemorySpanExporter,
  ReadableSpan,
  SimpleSpanProcessor,
} from '@opentelemetry/sdk-trace-base';

class LeitorManual extends MetricReader {
  protected onShutdown(): Promise<void> {
    return Promise.resolve();
  }

  protected onForceFlush(): Promise<void> {
    return Promise.resolve();
  }
}

export interface OtelEmMemoria {
  spans(): ReadableSpan[];
  metricas(): Promise<MetricData[]>;
  desligar(): Promise<void>;
}

export function ligarOtelEmMemoria(): OtelEmMemoria {
  const gerenciador = new AsyncLocalStorageContextManager().enable();
  context.setGlobalContextManager(gerenciador);

  const exportador = new InMemorySpanExporter();
  trace.setGlobalTracerProvider(
    new BasicTracerProvider({
      spanProcessors: [new SimpleSpanProcessor(exportador)],
    }),
  );

  const leitor = new LeitorManual();
  metrics.setGlobalMeterProvider(new MeterProvider({ readers: [leitor] }));

  let ativo = true;

  return {
    spans: () => exportador.getFinishedSpans(),
    metricas: async () => {
      const { resourceMetrics } = await leitor.collect();
      return resourceMetrics.scopeMetrics.flatMap((escopo) => escopo.metrics);
    },
    desligar: async () => {
      if (!ativo) {
        return;
      }
      ativo = false;
      await leitor.shutdown();
      gerenciador.disable();
      context.disable();
      trace.disable();
      metrics.disable();
    },
  };
}
