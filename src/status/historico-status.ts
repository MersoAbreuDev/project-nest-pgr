import { Injectable } from '@nestjs/common';

export const LIMITES_LATENCIA_MS = [5, 10, 25, 50, 100, 250, 500, 1000, 2500];
export const MINUTO_MS = 60_000;
export const MINUTOS_GUARDADOS = 1440;

const PERCENTIL_P95 = 0.95;

export interface AmostraRequisicao {
  status: number;
  duracaoMs: number;
}

export interface PontoSerie {
  inicio: number;
  requisicoes: number;
  errosCliente: number;
  errosServidor: number;
  mediaMs: number | null;
  p95Ms: number | null;
  maxMs: number | null;
}

export interface ResumoPeriodo {
  requisicoes: number;
  errosCliente: number;
  errosServidor: number;
  taxaErroServidor: number;
  mediaMs: number | null;
  p95Ms: number | null;
  maxMs: number | null;
}

interface Balde {
  requisicoes: number;
  errosCliente: number;
  errosServidor: number;
  somaMs: number;
  maxMs: number;
  faixas: number[];
}

function novoBalde(): Balde {
  return {
    requisicoes: 0,
    errosCliente: 0,
    errosServidor: 0,
    somaMs: 0,
    maxMs: 0,
    faixas: new Array<number>(LIMITES_LATENCIA_MS.length + 1).fill(0),
  };
}

function indiceDaFaixa(duracaoMs: number): number {
  const indice = LIMITES_LATENCIA_MS.findIndex((limite) => duracaoMs <= limite);
  return indice === -1 ? LIMITES_LATENCIA_MS.length : indice;
}

function somar(baldes: Balde[]): Balde {
  const total = novoBalde();
  for (const balde of baldes) {
    total.requisicoes += balde.requisicoes;
    total.errosCliente += balde.errosCliente;
    total.errosServidor += balde.errosServidor;
    total.somaMs += balde.somaMs;
    total.maxMs = Math.max(total.maxMs, balde.maxMs);
    balde.faixas.forEach((quantidade, indice) => {
      total.faixas[indice] += quantidade;
    });
  }
  return total;
}

function percentil95(balde: Balde): number | null {
  if (balde.requisicoes === 0) {
    return null;
  }
  const alvo = Math.ceil(balde.requisicoes * PERCENTIL_P95);
  let acumulado = 0;
  for (let indice = 0; indice < LIMITES_LATENCIA_MS.length; indice++) {
    acumulado += balde.faixas[indice];
    if (acumulado >= alvo) {
      return Math.min(LIMITES_LATENCIA_MS[indice], balde.maxMs);
    }
  }
  return balde.maxMs;
}

function mediaDe(balde: Balde): number | null {
  return balde.requisicoes === 0 ? null : balde.somaMs / balde.requisicoes;
}

@Injectable()
export class HistoricoStatus {
  readonly iniciadoEm = Date.now();
  private readonly baldes = new Map<number, Balde>();

  registrar(amostra: AmostraRequisicao): void {
    const minuto = Math.floor(Date.now() / MINUTO_MS);
    let balde = this.baldes.get(minuto);
    if (balde === undefined) {
      balde = novoBalde();
      this.baldes.set(minuto, balde);
      this.descartarAntigos(minuto);
    }

    balde.requisicoes++;
    balde.somaMs += amostra.duracaoMs;
    balde.maxMs = Math.max(balde.maxMs, amostra.duracaoMs);
    balde.faixas[indiceDaFaixa(amostra.duracaoMs)]++;
    if (amostra.status >= 500) {
      balde.errosServidor++;
    } else if (amostra.status >= 400) {
      balde.errosCliente++;
    }
  }

  serie(minutos: number, agrupadosEm: number): PontoSerie[] {
    const atual = Math.floor(Date.now() / MINUTO_MS);
    const primeiro = atual - minutos + 1;
    const pontos: PontoSerie[] = [];

    for (let inicio = primeiro; inicio <= atual; inicio += agrupadosEm) {
      const total = somar(this.baldesEntre(inicio, inicio + agrupadosEm - 1));
      pontos.push({
        inicio: inicio * MINUTO_MS,
        requisicoes: total.requisicoes,
        errosCliente: total.errosCliente,
        errosServidor: total.errosServidor,
        mediaMs: mediaDe(total),
        p95Ms: percentil95(total),
        maxMs: total.requisicoes === 0 ? null : total.maxMs,
      });
    }

    return pontos;
  }

  resumo(minutos: number): ResumoPeriodo {
    const atual = Math.floor(Date.now() / MINUTO_MS);
    const total = somar(this.baldesEntre(atual - minutos + 1, atual));

    return {
      requisicoes: total.requisicoes,
      errosCliente: total.errosCliente,
      errosServidor: total.errosServidor,
      taxaErroServidor:
        total.requisicoes === 0 ? 0 : total.errosServidor / total.requisicoes,
      mediaMs: mediaDe(total),
      p95Ms: percentil95(total),
      maxMs: total.requisicoes === 0 ? null : total.maxMs,
    };
  }

  private baldesEntre(primeiro: number, ultimo: number): Balde[] {
    const encontrados: Balde[] = [];
    for (let minuto = primeiro; minuto <= ultimo; minuto++) {
      const balde = this.baldes.get(minuto);
      if (balde !== undefined) {
        encontrados.push(balde);
      }
    }
    return encontrados;
  }

  private descartarAntigos(minutoAtual: number): void {
    const limite = minutoAtual - MINUTOS_GUARDADOS;
    for (const minuto of this.baldes.keys()) {
      if (minuto <= limite) {
        this.baldes.delete(minuto);
      }
    }
  }
}
