export type FiltroStatus =
  | { tipo: 'ausente' }
  | { tipo: 'valido'; status: string }
  | { tipo: 'invalido' };

const FORMATO_STATUS = /^[A-Z0-9_]+$/;

function maiusculaComoLegado(texto: string): string {
  return texto.replace(/[a-zſ]/g, (caractere) =>
    caractere === 'ſ' ? 'S' : caractere.toUpperCase(),
  );
}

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
