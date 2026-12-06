import { interpretarPlantaIdDoCaminho } from './filtro-planta-id';

describe('interpretarPlantaIdDoCaminho', () => {
  it.each([
    ['/api/dashboard/1', 1],
    ['/api/dashboard/12/', 12],
    ['/api/dashboard/007', 7],
    ['/api/dashboard/0', 0],
    ['/api/dashboard/2147483647', 2147483647],
    ['/api/dashboard/%31', 1],
    ['/api/dashboard/%20%202%20', 2],
    ['/api/dashboard/4/extra', 4],
    ['/api/dashboard//4', 4],
  ])('le o id de %s como %d', (caminho, plantaId) => {
    expect(interpretarPlantaIdDoCaminho(caminho)).toEqual({
      tipo: 'valido',
      plantaId,
    });
  });

  it.each([
    '/api/dashboard/',
    '/api/dashboard',
    '/api/dashboard/abc',
    '/api/dashboard/-1',
    '/api/dashboard/+1',
    '/api/dashboard/1.5',
    '/api/dashboard/%20',
    '/api/dashboard/1%2F2',
    '/api/dashboard/%ZZ',
    '/api/dashboard/%EF%BC%91',
    '/api/dashboard/1;DROP',
  ])('rejeita %s', (caminho) => {
    expect(interpretarPlantaIdDoCaminho(caminho)).toEqual({
      tipo: 'invalido',
    });
  });

  it.each([
    '/api/dashboard/2147483648',
    '/api/dashboard/99999999999',
    '/api/dashboard/99999999999999999999999',
  ])('reconhece %s como acima do maior id possivel', (caminho) => {
    expect(interpretarPlantaIdDoCaminho(caminho)).toEqual({
      tipo: 'fora_do_intervalo',
    });
  });
});
