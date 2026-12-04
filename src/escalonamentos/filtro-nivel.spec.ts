import { interpretarFiltroNivel } from './filtro-nivel';

describe('interpretarFiltroNivel', () => {
  it.each([undefined, null, '', '   ', '\t\n'])(
    'trata %p como filtro ausente',
    (valor) => {
      expect(interpretarFiltroNivel(valor)).toEqual({ tipo: 'ausente' });
    },
  );

  it.each(['N1', 'N2', 'N3', 'N4', 'N5'])('aceita %s', (nivel) => {
    expect(interpretarFiltroNivel(nivel)).toEqual({
      tipo: 'valido',
      nivel,
    });
  });

  it('normaliza caixa e espacos', () => {
    expect(interpretarFiltroNivel('  n3 ')).toEqual({
      tipo: 'valido',
      nivel: 'N3',
    });
  });

  it.each(['N0', 'N6', 'N', '3', 'N33', 'NN1', 'X1', "N1' OR '1'='1", 'N1,N2'])(
    'rejeita o texto %p',
    (valor) => {
      expect(interpretarFiltroNivel(valor)).toEqual({ tipo: 'invalido' });
    },
  );

  it.each([['N1', 'N2'], ['N1'], { a: 'N1' }, 3, true])(
    'rejeita valor que nao e texto: %p',
    (valor) => {
      expect(interpretarFiltroNivel(valor)).toEqual({ tipo: 'invalido' });
    },
  );
});
