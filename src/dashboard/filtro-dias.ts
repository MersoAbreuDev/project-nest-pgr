import { textoDoParametro } from '../common/texto/parametro-texto';
import {
  JANELA_MAXIMA_DIAS,
  JANELA_MINIMA_DIAS,
  LIMITE_PADRAO_SNAPSHOTS,
} from './dashboard.constants';

const INTEIRO = /^[\t-\r ]*([+-]?\d+)[\t-\r ]*$/;

export function interpretarJanelaDias(valor: unknown): number {
  const texto = textoDoParametro(valor);
  const partes = texto === undefined ? null : INTEIRO.exec(texto);
  if (partes === null) {
    return LIMITE_PADRAO_SNAPSHOTS;
  }

  const dias = Number(partes[1]);
  return dias >= JANELA_MINIMA_DIAS && dias <= JANELA_MAXIMA_DIAS
    ? dias
    : LIMITE_PADRAO_SNAPSHOTS;
}
