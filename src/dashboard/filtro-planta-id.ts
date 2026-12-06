import { segmentoDoCaminho } from '../common/texto/caminho-como-legado';
import { MAIOR_ID_DE_PLANTA } from './dashboard.constants';

export type FiltroPlantaId =
  | { tipo: 'valido'; plantaId: number }
  | { tipo: 'fora_do_intervalo' }
  | { tipo: 'invalido' };

const SOMENTE_DIGITOS = /^\d+$/;
const POSICAO_DO_ID_NO_CAMINHO = 2;

export function interpretarPlantaIdDoCaminho(caminho: string): FiltroPlantaId {
  const bruto = segmentoDoCaminho(caminho, POSICAO_DO_ID_NO_CAMINHO);

  if (!SOMENTE_DIGITOS.test(bruto)) {
    return { tipo: 'invalido' };
  }

  const plantaId = BigInt(bruto);
  return plantaId > MAIOR_ID_DE_PLANTA
    ? { tipo: 'fora_do_intervalo' }
    : { tipo: 'valido', plantaId: Number(plantaId) };
}
