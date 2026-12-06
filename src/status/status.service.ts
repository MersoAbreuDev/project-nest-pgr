import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { HealthService } from '../health/health.service';
import { HistoricoStatus, PontoSerie, ResumoPeriodo } from './historico-status';

export type EstadoGeral = 'operacional' | 'instavel' | 'fora';

export interface JanelaStatus {
  chave: string;
  rotulo: string;
  minutos: number;
  agrupadosEm: number;
}

export const JANELAS: readonly JanelaStatus[] = [
  { chave: '1h', rotulo: 'Última hora', minutos: 60, agrupadosEm: 1 },
  { chave: '6h', rotulo: '6 horas', minutos: 360, agrupadosEm: 5 },
  { chave: '24h', rotulo: '24 horas', minutos: 1440, agrupadosEm: 15 },
];

export const JANELA_PADRAO = JANELAS[0];

export const MINUTOS_DO_ESTADO_ATUAL = 5;
export const MINIMO_DE_REQUISICOES_PARA_AVALIAR = 5;
export const LIMITE_TAXA_ERRO_INSTAVEL = 0.05;
export const LIMITE_LATENCIA_BANCO_INSTAVEL_MS = 500;

export interface DadosStatus {
  geral: EstadoGeral;
  motivo: string;
  banco: { disponivel: boolean; latenciaMs: number };
  iniciadoEm: number;
  geradoEm: number;
  consultasAcumuladas: number;
  janela: JanelaStatus;
  janelas: readonly JanelaStatus[];
  resumo: ResumoPeriodo;
  serie: PontoSerie[];
}

export function escolherJanela(chave: unknown): JanelaStatus {
  return JANELAS.find((janela) => janela.chave === chave) ?? JANELA_PADRAO;
}

export function avaliarEstado(
  banco: { disponivel: boolean; latenciaMs: number },
  recente: ResumoPeriodo,
): { geral: EstadoGeral; motivo: string } {
  if (!banco.disponivel) {
    return { geral: 'fora', motivo: 'O banco de dados não está respondendo.' };
  }
  if (banco.latenciaMs > LIMITE_LATENCIA_BANCO_INSTAVEL_MS) {
    return {
      geral: 'instavel',
      motivo: 'O banco de dados está respondendo devagar.',
    };
  }
  if (
    recente.requisicoes >= MINIMO_DE_REQUISICOES_PARA_AVALIAR &&
    recente.taxaErroServidor >= LIMITE_TAXA_ERRO_INSTAVEL
  ) {
    return {
      geral: 'instavel',
      motivo: 'Há muitos erros de servidor nos últimos minutos.',
    };
  }
  return {
    geral: 'operacional',
    motivo: 'API e banco de dados respondendo normalmente.',
  };
}

@Injectable()
export class StatusService {
  constructor(
    private readonly historico: HistoricoStatus,
    private readonly health: HealthService,
    private readonly database: DatabaseService,
  ) {}

  async obter(janela: JanelaStatus): Promise<DadosStatus> {
    const inicio = performance.now();
    const saude = await this.health.check();
    const banco = {
      disponivel: saude.status === 'ok',
      latenciaMs: performance.now() - inicio,
    };
    const recente = this.historico.resumo(MINUTOS_DO_ESTADO_ATUAL);
    const { geral, motivo } = avaliarEstado(banco, recente);

    return {
      geral,
      motivo,
      banco,
      iniciadoEm: this.historico.iniciadoEm,
      geradoEm: Date.now(),
      consultasAcumuladas: this.database.queriesExecuted,
      janela,
      janelas: JANELAS,
      resumo: this.historico.resumo(janela.minutos),
      serie: this.historico.serie(janela.minutos, janela.agrupadosEm),
    };
  }
}
