import { MAIOR_ID_DE_PLANTA } from './dashboard.constants';

export type FiltroPlantaId =
  | { tipo: 'valido'; plantaId: number }
  | { tipo: 'fora_do_intervalo' }
  | { tipo: 'invalido' };

const SOMENTE_DIGITOS = /^\d+$/;
const POSICAO_DO_ID_NO_CAMINHO = 2;

function decodificar(segmento: string): string {
  try {
    return decodeURIComponent(segmento);
  } catch {
    return segmento;
  }
}

export function interpretarPlantaIdDoCaminho(caminho: string): FiltroPlantaId {
  const segmentos = caminho.split('/').filter((segmento) => segmento !== '');
  const bruto = segmentos[POSICAO_DO_ID_NO_CAMINHO] ?? '';
  const limpo = decodificar(bruto).trim();

  if (!SOMENTE_DIGITOS.test(limpo)) {
    return { tipo: 'invalido' };
  }

  const plantaId = BigInt(limpo);
  return plantaId > MAIOR_ID_DE_PLANTA
    ? { tipo: 'fora_do_intervalo' }
    : { tipo: 'valido', plantaId: Number(plantaId) };
}
