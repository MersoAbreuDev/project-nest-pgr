import { criarAdaptadorHttp } from './roteamento';

describe('criarAdaptadorHttp', () => {
  it('liga a diferenciacao entre maiusculas e minusculas nas rotas', () => {
    const servidor = criarAdaptadorHttp().getInstance();

    expect(servidor.enabled('case sensitive routing')).toBe(true);
  });

  it('nao anuncia o framework no cabecalho X-Powered-By', () => {
    const servidor = criarAdaptadorHttp().getInstance();

    expect(servidor.enabled('x-powered-by')).toBe(false);
  });
});
