import { criarAdaptadorHttp, protegerCaminhoDaRequisicao } from './roteamento';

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

describe('protegerCaminhoDaRequisicao', () => {
  function executar(url: string): { url: string; chamadas: number } {
    const req = { url };
    let chamadas = 0;
    protegerCaminhoDaRequisicao(req, {}, () => {
      chamadas += 1;
    });
    return { url: req.url, chamadas };
  }

  it.each([
    ['/api/dashboard/%ZZ', '/api/dashboard/%25ZZ'],
    ['/api/reunioes/%/resumo', '/api/reunioes/%25/resumo'],
    ['/api/piaps?x=%ZZ', '/api/piaps?x=%ZZ'],
    ['/api/dashboard/%ZZ?a=1&b=%', '/api/dashboard/%25ZZ?a=1&b=%'],
    ['/api/piaps', '/api/piaps'],
  ])('reescreve %s como %s e segue adiante', (entrada, esperado) => {
    expect(executar(entrada)).toEqual({ url: esperado, chamadas: 1 });
  });
});
