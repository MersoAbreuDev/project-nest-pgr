import { NOME_INDICADOR_MAIOR_MELHOR } from './dashboard.constants';

export type Semaforo = 'VERDE' | 'AMARELO' | 'VERMELHO';

export function calcularSemaforo(
  nomeIndicador: string,
  valorEfetivo: number,
  limiteVerde: number,
  limiteAmarelo: number,
): Semaforo {
  if (nomeIndicador === NOME_INDICADOR_MAIOR_MELHOR) {
    if (valorEfetivo >= limiteVerde) {
      return 'VERDE';
    }
    return valorEfetivo >= limiteAmarelo ? 'AMARELO' : 'VERMELHO';
  }

  if (valorEfetivo <= limiteVerde) {
    return 'VERDE';
  }
  return valorEfetivo <= limiteAmarelo ? 'AMARELO' : 'VERMELHO';
}
