import { maiusculaComoLegado } from './maiuscula-como-legado';

describe('maiusculaComoLegado', () => {
  it('converte letras ASCII minusculas', () => {
    expect(maiusculaComoLegado('noite_2')).toBe('NOITE_2');
  });

  it('mantem o que ja e maiusculo, digitos e simbolos', () => {
    expect(maiusculaComoLegado('A-1 B')).toBe('A-1 B');
  });

  it('converte o s longo para S como o legado', () => {
    expect(maiusculaComoLegado('\u017f')).toBe('S');
  });

  it('nao converte o i sem ponto, que o legado deixa como esta', () => {
    expect(maiusculaComoLegado('no\u0131te')).toBe('NO\u0131TE');
  });

  it('nao expande caracteres especiais como o eszett', () => {
    expect(maiusculaComoLegado('stra\u00dfe')).toBe('STRA\u00dfE');
  });
});
