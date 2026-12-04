import { interpretarFiltroTurno } from './filtro-turno';

describe('interpretarFiltroTurno', () => {
  it.each([
    ['A', 'MANHA'],
    ['a', 'MANHA'],
    ['MANHA', 'MANHA'],
    ['  manha ', 'MANHA'],
    ['B', 'TARDE'],
    ['Tarde', 'TARDE'],
    ['C', 'NOITE'],
    ['c', 'NOITE'],
    ['NOITE', 'NOITE'],
    ['noite', 'NOITE'],
  ])('interpreta %j como %s', (valor, turno) => {
    expect(interpretarFiltroTurno(valor)).toBe(turno);
  });

  it.each([
    undefined,
    null,
    '',
    '   ',
    'D',
    'zzz',
    'manh\u00e3',
    'no\u0131te',
    'A,B',
    'constructor',
    '__proto__',
    7,
  ])('ignora %p sem erro', (valor) => {
    expect(interpretarFiltroTurno(valor)).toBeUndefined();
  });

  it('ignora parametro repetido, que vira texto com virgula', () => {
    expect(interpretarFiltroTurno(['A', 'B'])).toBeUndefined();
  });
});
