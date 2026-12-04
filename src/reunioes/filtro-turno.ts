import { maiusculaComoLegado } from '../common/texto/maiuscula-como-legado';
import { textoDoParametro } from '../common/texto/parametro-texto';

export type Turno = 'MANHA' | 'TARDE' | 'NOITE';

const TURNOS = new Map<string, Turno>([
  ['A', 'MANHA'],
  ['MANHA', 'MANHA'],
  ['B', 'TARDE'],
  ['TARDE', 'TARDE'],
  ['C', 'NOITE'],
  ['NOITE', 'NOITE'],
]);

export function interpretarFiltroTurno(valor: unknown): Turno | undefined {
  const texto = textoDoParametro(valor);
  if (texto === undefined) {
    return undefined;
  }
  return TURNOS.get(maiusculaComoLegado(texto.trim()));
}
