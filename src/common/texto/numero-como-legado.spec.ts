import { numeroComoLegado } from './numero-como-legado';

describe('numeroComoLegado', () => {
  it.each([
    ['8', 8],
    ['4.49', 4.49],
    ['-2.5', -2.5],
    ['+5', 5],
    ['  7 ', 7],
    ['\t7\n', 7],
    ['.5', 0.5],
    ['5.', 5],
    ['1e2', 100],
    ['1E-2', 0.01],
    ['1.5e3', 1500],
    ['0007', 7],
    ['0', 0],
    ['-0.0', -0],
  ])('le %j como %d', (texto, esperado) => {
    expect(numeroComoLegado(texto)).toBe(esperado);
  });

  it.each([
    ['4,49', 449],
    ['1,234.5', 1234.5],
    ['5,', 5],
    ['1,5', 15],
    ['1,,5', 15],
  ])(
    'trata a virgula como separador de milhar em %j, como o .NET (%d)',
    (texto, esperado) => {
      expect(numeroComoLegado(texto)).toBe(esperado);
    },
  );

  it.each([[',5', 0.5]])(
    'troca a virgula por ponto quando a leitura direta falha em %j (%d)',
    (texto, esperado) => {
      expect(numeroComoLegado(texto)).toBe(esperado);
    },
  );

  it.each([
    ['5-', -5],
    ['5+', 5],
    ['5 -', -5],
    ['5 +', 5],
    ['(3)', -3],
    ['(3.5)', -3.5],
  ])('le o sinal atras ou parenteses em %j como %d', (texto, esperado) => {
    expect(numeroComoLegado(texto)).toBe(esperado);
  });

  it.each([
    null,
    '',
    '   ',
    'abc',
    '-',
    '+',
    '.',
    ',',
    '1 2',
    '1.2.3',
    '0x10',
    '1e',
    '--5',
    '+5-',
    '(3',
    '3)',
    '(-3)',
    '()',
    ',5,5',
    '- 5',
    '+ 5',
    '( 3 )',
    'Infinity',
    'NaN',
  ])('nao reconhece %j', (texto) => {
    expect(numeroComoLegado(texto)).toBeUndefined();
  });

  it('nao usa o espaco nao separavel como espaco em branco', () => {
    expect(numeroComoLegado('\u00a07')).toBeUndefined();
  });
});
