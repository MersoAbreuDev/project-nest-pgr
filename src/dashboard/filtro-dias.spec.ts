import { interpretarJanelaDias } from './filtro-dias';

describe('interpretarJanelaDias', () => {
  it.each([
    ['1', 1],
    ['5', 5],
    ['30', 30],
    ['+4', 4],
    ['0007', 7],
    [' 4 ', 4],
    ['\t4\n', 4],
  ])('aceita %j como %d dias', (valor, dias) => {
    expect(interpretarJanelaDias(valor)).toBe(dias);
  });

  it.each([
    undefined,
    null,
    '',
    '   ',
    '0',
    '-1',
    '31',
    '5.0',
    'abc',
    '4 dias',
    '99999999999',
    '3,4',
    '\u00a04',
    7,
    {},
  ])('usa o padrao de 10 para %p', (valor) => {
    expect(interpretarJanelaDias(valor)).toBe(10);
  });

  it('usa o padrao quando o parametro se repete', () => {
    expect(interpretarJanelaDias(['3', '4'])).toBe(10);
  });
});
