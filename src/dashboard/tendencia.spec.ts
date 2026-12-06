import { interpretarTendencia } from './tendencia';

describe('interpretarTendencia', () => {
  describe('valor gravado no snapshot', () => {
    it.each([
      [{ tendencia: 'MELHORA' }, 'MELHORA'],
      [{ trend: 'QUEDA' }, 'QUEDA'],
      [{ tendencia: 'SUBINDO ' }, 'SUBINDO '],
      [{ tendencia: 'MELHORA', trend: 'QUEDA' }, 'MELHORA'],
    ])('le %j como %s', (kpiJson, esperado) => {
      expect(interpretarTendencia(kpiJson, 80, -1)).toBe(esperado);
    });

    it.each([
      [{ tendencia: '' }],
      [{ tendencia: '   ' }],
      [{ tendencia: null }],
      [{ tendencia: null, trend: 'QUEDA' }],
      [{ trend: null }],
      [{ trend: '  ' }],
      [{}],
      [{ outro: 1 }],
      [null],
      [undefined],
      [[1, 2]],
      ['texto'],
      [7],
    ])('usa ESTAVEL para %j, sem olhar o OEE', (kpiJson) => {
      expect(interpretarTendencia(kpiJson, 90, 10)).toBe('ESTAVEL');
    });
  });

  describe('quando o valor gravado nao e texto', () => {
    it.each([
      [{ tendencia: 5 }],
      [{ tendencia: true }],
      [{ tendencia: { a: 1 } }],
      [{ tendencia: [] }],
      [{ trend: 7 }],
    ])('compara o OEE com o anterior para %j', (kpiJson) => {
      expect(interpretarTendencia(kpiJson, 80, 70)).toBe('MELHORA');
    });

    it.each([
      [70.6, 70, 'MELHORA'],
      [70.5, 70, 'ESTAVEL'],
      [69.5, 70, 'ESTAVEL'],
      [69.4, 70, 'QUEDA'],
      [80, 80, 'ESTAVEL'],
    ])('OEE %d contra %d resulta em %s', (oee, anterior, esperado) => {
      expect(interpretarTendencia({ tendencia: 1 }, oee, anterior)).toBe(
        esperado,
      );
    });

    it('sem OEE anterior valido, resulta em ESTAVEL', () => {
      expect(interpretarTendencia({ tendencia: 1 }, 99, -1)).toBe('ESTAVEL');
    });

    it('aceita OEE anterior igual a zero', () => {
      expect(interpretarTendencia({ tendencia: 1 }, 5, 0)).toBe('MELHORA');
    });
  });
});
