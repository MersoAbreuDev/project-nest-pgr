import {
  linkDoVisualizador,
  TAMANHO_MAXIMO_DA_ROTA,
  validarRota,
} from './rota-visualizavel';

describe('validarRota', () => {
  it.each([
    '/health',
    '/api',
    '/api/piaps',
    '/api/dashboard/2',
    '/api/reunioes/5/resumo',
    '/api/piaps?status=aberto&nivel=N1',
    '/api/caminho%20com%20escape',
  ])('aceita %s', (rota) => {
    expect(validarRota(rota)).toBe(rota);
  });

  it('remove espacos nas pontas', () => {
    expect(validarRota('  /api/piaps  ')).toBe('/api/piaps');
  });

  it.each([
    undefined,
    null,
    42,
    ['/api/piaps'],
    '',
    'api/piaps',
    '/docs',
    '/status',
    '/visualizar?rota=/api/piaps',
    '/healthz',
    '/apis',
    'https://exemplo.com/api',
    '//exemplo.com/api',
    '/api/piaps#ancora',
    '/api/com espaco',
  ])('recusa %p', (valor) => {
    expect(validarRota(valor)).toBeNull();
  });

  it('recusa rota longa demais', () => {
    expect(
      validarRota(`/api/${'a'.repeat(TAMANHO_MAXIMO_DA_ROTA)}`),
    ).toBeNull();
  });
});

describe('linkDoVisualizador', () => {
  it('monta o link com a rota codificada', () => {
    expect(linkDoVisualizador('/api/piaps?nivel=N1')).toBe(
      '/visualizar?rota=%2Fapi%2Fpiaps%3Fnivel%3DN1',
    );
  });
});
