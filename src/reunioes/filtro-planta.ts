import { textoDoParametro } from '../common/texto/parametro-texto';
import { MAIOR_ID_DE_PLANTA } from './reunioes.constants';

export type FiltroPlanta =
  | { tipo: 'ausente' }
  | { tipo: 'valido'; plantaId: number }
  | { tipo: 'fora_do_intervalo' }
  | { tipo: 'invalido'; valorRecebido: string };

const SOMENTE_DIGITOS = /^[0-9]+$/;

export function interpretarFiltroPlanta(valor: unknown): FiltroPlanta {
  const texto = textoDoParametro(valor);
  const limpo = texto?.trim() ?? '';
  if (texto === undefined || limpo === '') {
    return { tipo: 'ausente' };
  }

  if (!SOMENTE_DIGITOS.test(limpo)) {
    return { tipo: 'invalido', valorRecebido: texto };
  }

  const plantaId = BigInt(limpo);
  return plantaId > MAIOR_ID_DE_PLANTA
    ? { tipo: 'fora_do_intervalo' }
    : { tipo: 'valido', plantaId: Number(plantaId) };
}
