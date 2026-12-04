import { maiusculaComoLegado } from '../common/texto/maiuscula-como-legado';

export type FiltroStatus =
  | { tipo: 'ausente' }
  | { tipo: 'valido'; status: string }
  | { tipo: 'invalido' };

const FORMATO_STATUS = /^[A-Z0-9_]+$/;

export function interpretarFiltroStatus(valor: unknown): FiltroStatus {
  if (valor === undefined || valor === null) {
    return { tipo: 'ausente' };
  }
  if (typeof valor !== 'string') {
    return { tipo: 'invalido' };
  }
  const limpo = valor.trim();
  if (limpo === '') {
    return { tipo: 'ausente' };
  }
  const status = maiusculaComoLegado(limpo);
  return FORMATO_STATUS.test(status)
    ? { tipo: 'valido', status }
    : { tipo: 'invalido' };
}
