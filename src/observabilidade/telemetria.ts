import { Injectable } from '@nestjs/common';
import {
  Attributes,
  context,
  metrics,
  propagation,
  SpanKind,
  SpanStatusCode,
  trace,
} from '@opentelemetry/api';
import type { IncomingHttpHeaders } from 'node:http';
import { registrarConsulta } from './contexto-requisicao';

export const NOME_SERVICO = 'pgr-api';

export interface EstadoPool {
  total: number;
  ocioso: number;
  aguardando: number;
}

export interface DadosRequisicao {
  metodo: string;
  rota: string;
  status: number;
  duracaoMs: number;
  consultas: number;
}

export interface RequisicaoRastreada {
  executar<T>(funcao: () => T): T;
  concluir(rota: string, status: number): void;
}

export function operacaoSql(texto: string): string {
  const [primeira] = texto.trim().split(/\s+/, 1);
  return primeira.toUpperCase();
}

@Injectable()
export class Telemetria {
  private readonly tracer = trace.getTracer(NOME_SERVICO);
  private readonly meter = metrics.getMeter(NOME_SERVICO);

  private readonly duracaoRequisicao = this.meter.createHistogram(
    'pgr.http.request.duration',
    { unit: 'ms', description: 'Duracao das requisicoes HTTP' },
  );

  private readonly consultasPorRequisicao = this.meter.createHistogram(
    'pgr.http.request.db_queries',
    {
      unit: '{query}',
      description: 'Consultas SQL executadas por requisicao HTTP',
    },
  );

  private readonly duracaoConsulta = this.meter.createHistogram(
    'pgr.db.query.duration',
    { unit: 'ms', description: 'Duracao das consultas SQL' },
  );

  private readonly errosConsulta = this.meter.createCounter(
    'pgr.db.query.errors',
    { unit: '{error}', description: 'Consultas SQL que terminaram em erro' },
  );

  iniciarRequisicao(
    metodo: string,
    caminho: string,
    cabecalhos: IncomingHttpHeaders,
  ): RequisicaoRastreada {
    const pai = propagation.extract(context.active(), cabecalhos);
    const span = this.tracer.startSpan(
      metodo,
      {
        kind: SpanKind.SERVER,
        attributes: { 'http.request.method': metodo, 'url.path': caminho },
      },
      pai,
    );
    const ativo = trace.setSpan(pai, span);

    return {
      executar: (funcao) => context.with(ativo, funcao),
      concluir: (rota, status) => {
        span.updateName(`${metodo} ${rota}`);
        span.setAttributes({
          'http.route': rota,
          'http.response.status_code': status,
        });
        if (status >= 500) {
          span.setStatus({ code: SpanStatusCode.ERROR });
        }
        span.end();
      },
    };
  }

  registrarRequisicao(dados: DadosRequisicao): void {
    const atributos: Attributes = {
      'http.request.method': dados.metodo,
      'http.route': dados.rota,
      'http.response.status_code': dados.status,
    };
    this.duracaoRequisicao.record(dados.duracaoMs, atributos);
    this.consultasPorRequisicao.record(dados.consultas, {
      'http.route': dados.rota,
    });
  }

  medirConsulta<T>(
    nome: string,
    texto: string,
    executar: () => Promise<T>,
  ): Promise<T> {
    const atributos: Attributes = {
      'db.system.name': 'postgresql',
      'db.operation.name': operacaoSql(texto),
      'pgr.db.query.name': nome,
    };

    return this.tracer.startActiveSpan(
      `db ${nome}`,
      {
        kind: SpanKind.CLIENT,
        attributes: { ...atributos, 'db.query.text': texto },
      },
      async (span) => {
        const inicio = performance.now();
        try {
          return await executar();
        } catch (error_) {
          span.recordException(
            error_ instanceof Error ? error_ : String(error_),
          );
          span.setStatus({ code: SpanStatusCode.ERROR });
          this.errosConsulta.add(1, atributos);
          throw error_;
        } finally {
          const duracao = performance.now() - inicio;
          this.duracaoConsulta.record(duracao, atributos);
          registrarConsulta(duracao);
          span.end();
        }
      },
    );
  }

  observarPool(ler: () => EstadoPool): void {
    const conexoes = this.meter.createObservableGauge(
      'pgr.db.pool.connections',
      {
        unit: '{connection}',
        description: 'Conexoes do pool do banco por estado',
      },
    );
    conexoes.addCallback((resultado) => {
      const estado = ler();
      resultado.observe(estado.total, { state: 'total' });
      resultado.observe(estado.ocioso, { state: 'idle' });
      resultado.observe(estado.aguardando, { state: 'waiting' });
    });
  }
}
