import { NIVEIS_HIERARQUICOS, NivelHierarquico } from './escalonamentos.types';

export type FiltroNivel =
  | { tipo: 'ausente' }
  | { tipo: 'valido'; nivel: NivelHierarquico }
  | { tipo: 'invalido' };

const AUSENTE: FiltroNivel = { tipo: 'ausente' };
const INVALIDO: FiltroNivel = { tipo: 'invalido' };

function ehNivel(texto: string): texto is NivelHierarquico {
  return (NIVEIS_HIERARQUICOS as readonly string[]).includes(texto);
}

export function interpretarFiltroNivel(valor: unknown): FiltroNivel {
  if (valor === undefined || valor === null) {
    return AUSENTE;
  }

  if (typeof valor !== 'string') {
    return INVALIDO;
  }

  const texto = valor.trim().toUpperCase();
  if (texto === '') {
    return AUSENTE;
  }

  return ehNivel(texto) ? { tipo: 'valido', nivel: texto } : INVALIDO;
}
