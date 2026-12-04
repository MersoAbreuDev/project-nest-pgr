import { textoDoParametro } from './parametro-texto';

describe('textoDoParametro', () => {
  it('devolve o texto quando o parametro e uma string', () => {
    expect(textoDoParametro(' abc ')).toBe(' abc ');
  });

  it('une com virgula quando o parametro se repete, como o legado', () => {
    expect(textoDoParametro(['1', '2'])).toBe('1,2');
  });

  it.each([undefined, null, 7, { a: 1 }, true])(
    'devolve indefinido para %p',
    (valor) => {
      expect(textoDoParametro(valor)).toBeUndefined();
    },
  );
});
