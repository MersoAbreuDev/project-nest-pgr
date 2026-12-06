import {
  caminhoComoLegado,
  caminhoDeRotaComoLegado,
  protegerEscapesInvalidos,
  segmentoDoCaminho,
} from './caminho-como-legado';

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

describe('protegerEscapesInvalidos', () => {
  it.each([
    ['/api/reunioes/%ZZ/resumo', '/api/reunioes/%25ZZ/resumo'],
    ['/api/reunioes/3%/resumo', '/api/reunioes/3%25/resumo'],
    ['/api/dashboard/%', '/api/dashboard/%25'],
    ['/api/%E0%A4%A', '/api/%25E0%25A4%25A'],
    ['/api/%C3%28', '/api/%25C3%2528'],
    ['/api/%41%zz', '/api/%41%25zz'],
  ])('escapa o que nao decodifica em %s', (entrada, esperado) => {
    expect(protegerEscapesInvalidos(entrada)).toBe(esperado);
  });

  it.each([
    '/api/reunioes/5/resumo',
    '/api/reunioes/%205/resumo',
    '/api/reunioes/%E2%82%AC/resumo',
    '/api/reunioes/%35/resumo',
    '/api/reunioes/%25/resumo',
  ])('mantem %s como veio', (entrada) => {
    expect(protegerEscapesInvalidos(entrada)).toBe(entrada);
  });
});

describe('caminhoDeRotaComoLegado', () => {
  it.each([
    ['/api/%75xyz', '/api/uxyz'],
    ['/api/x%2fy', '/api/x%2Fy'],
    ['/api/%e2%82%ac', '/api/%E2%82%AC'],
    ['/api/%ZZ', '/api/%25ZZ'],
    ['/%', '/%25'],
    ['/api/%c3', '/api/%c3'],
    ['/api/%7e%7E', '/api/~~'],
    ['/api/%41%zz?a=%ZZ', '/api/A%25zz'],
    ['/api//piaps', '/api//piaps'],
  ])('mostra %s como %s', (entrada, esperado) => {
    expect(caminhoDeRotaComoLegado(entrada)).toBe(esperado);
  });
});
