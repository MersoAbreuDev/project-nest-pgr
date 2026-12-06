import { interpretarReuniaoIdDoCaminho } from './filtro-reuniao-id';

describe('interpretarReuniaoIdDoCaminho', () => {
  it.each([
    ['/api/reunioes/5/resumo', '5'],
    ['/api/reunioes/5/resumo/', '5'],
    ['/api/reunioes/005/resumo', '5'],
    ['/api/reunioes/0/resumo', '0'],
    ['/api/reunioes/%35/resumo', '5'],
    ['/api/reunioes/5/res%75mo', '5'],
    ['/api/reunioes/5/x/resumo', '5'],
    ['/api/reunioes//5/resumo', '5'],
    ['/api/reunioes/9223372036854775807/resumo', '9223372036854775807'],
  ])('le o id de %s como %s', (caminho, reuniaoId) => {
    expect(interpretarReuniaoIdDoCaminho(caminho)).toEqual({
      tipo: 'valido',
      reuniaoId,
    });
  });

  it.each([
    '/api/reunioes/resumo',
    '/api/reunioes//resumo',
    '/api/reunioes/resumo/',
    '/api/reunioes/abc/resumo',
    '/api/reunioes/-5/resumo',
    '/api/reunioes/+5/resumo',
    '/api/reunioes/5.0/resumo',
    '/api/reunioes/%205/resumo',
    '/api/reunioes/5%2e/resumo',
    '/api/reunioes/%E2%82%AC/resumo',
    '/api/reunioes/1;DROP/resumo',
  ])('rejeita o id de %s', (caminho) => {
    expect(interpretarReuniaoIdDoCaminho(caminho)).toEqual({
      tipo: 'invalido',
    });
  });

  it.each([
    '/api/reunioes/9223372036854775808/resumo',
    '/api/reunioes/99999999999999999999999/resumo',
  ])('reconhece %s como acima do maior id possivel', (caminho) => {
    expect(interpretarReuniaoIdDoCaminho(caminho)).toEqual({
      tipo: 'fora_do_intervalo',
    });
  });

  it.each([
    '/api/reunioes/5',
    '/api/reunioes/5/',
    '/api/reunioes/5/Resumo',
    '/api/reunioes/5/resumo//',
    '/api/reunioes/5resumo',
    '/api/reunioes/5%2Fresumo',
    '/api/reunioes/5/resumo/extra',
  ])('trata %s como rota inexistente', (caminho) => {
    expect(interpretarReuniaoIdDoCaminho(caminho)).toEqual({
      tipo: 'rota_inexistente',
    });
  });
});
