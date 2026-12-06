import { caminhoComoLegado, segmentoDoCaminho } from './caminho-como-legado';

describe('caminhoComoLegado', () => {
  it.each([
    ['/api/reunioes/%35/resumo', '/api/reunioes/5/resumo'],
    ['/api/reunioes/5/res%75mo', '/api/reunioes/5/resumo'],
    ['/api/reunioes/%52%45/resumo', '/api/reunioes/RE/resumo'],
    ['/a%2Db%2eC%5f%7E', '/a-b.C_~'],
    ['%41%5A%61%7a%30%39', 'AZaz09'],
  ])('decodifica so caracteres nao reservados em %s', (entrada, esperado) => {
    expect(caminhoComoLegado(entrada)).toBe(esperado);
  });

  it.each([
    '/api/reunioes/%205/resumo',
    '/api/reunioes/5%2Fresumo',
    '/api/reunioes/%E2%82%AC/resumo',
    '/api/reunioes/%40/resumo',
    '/api/reunioes/%ZZ/resumo',
    '/api/reunioes/%3/resumo',
  ])('mantem %s como veio', (entrada) => {
    expect(caminhoComoLegado(entrada)).toBe(entrada);
  });
});

describe('segmentoDoCaminho', () => {
  it.each([
    ['/api/reunioes/5/resumo', 2, '5'],
    ['/api/reunioes//5/resumo', 2, '5'],
    ['/api/reunioes/%35/resumo', 2, '5'],
    ['/api/reunioes/resumo', 2, 'resumo'],
    ['/api/reunioes', 2, ''],
    ['/', 0, ''],
  ])('le o segmento de %s na posicao %d', (caminho, posicao, esperado) => {
    expect(segmentoDoCaminho(caminho, posicao)).toBe(esperado);
  });
});
