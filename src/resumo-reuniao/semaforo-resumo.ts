import { NOME_INDICADOR_MAIOR_MELHOR } from '../dashboard/dashboard.constants';
import { Semaforo } from '../dashboard/semaforo';

export function calcularSemaforoDoResumo(
  nomeIndicador: string,
  valorEfetivo: number,
  limiteVerde: number,
  limiteAmarelo: number,
): Semaforo {
  if (nomeIndicador === NOME_INDICADOR_MAIOR_MELHOR) {
    if (valorEfetivo < limiteAmarelo) {
      return valorEfetivo >= limiteVerde ? 'AMARELO' : 'VERMELHO';
    }
    return 'VERDE';
  }

  if (valorEfetivo > limiteVerde) {
    return valorEfetivo <= limiteAmarelo ? 'AMARELO' : 'VERMELHO';
  }
  return 'VERDE';
}
