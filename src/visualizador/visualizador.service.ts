import { Injectable } from '@nestjs/common';

export const TEMPO_LIMITE_MS = 10_000;

export interface ResultadoConsulta {
  status: number;
  duracaoMs: number;
  bytes: number;
  texto: string;
}

@Injectable()
export class VisualizadorService {
  async consultar(porta: number, rota: string): Promise<ResultadoConsulta> {
    const inicio = performance.now();
    const resposta = await fetch(`http://127.0.0.1:${porta}${rota}`, {
      redirect: 'manual',
      signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
    });
    const texto = await resposta.text();

    return {
      status: resposta.status,
      duracaoMs: performance.now() - inicio,
      bytes: Buffer.byteLength(texto),
      texto,
    };
  }
}
