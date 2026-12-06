import type { Request } from 'express';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';
import { RespostaDashboard } from './dashboard.types';

const RESPOSTA: RespostaDashboard = {
  planta: { id: 2, nome: 'Beta', codigo: 'PL-02' },
  tempo_ms: 1,
  consultas_sql: 2,
  snapshots: [],
};

function requisicao(path: string): Request {
  return { path } as Request;
}

describe('DashboardController', () => {
  it('repassa o caminho e a janela de dias ao service e devolve a resposta', async () => {
    const obter = jest.fn().mockResolvedValue(RESPOSTA);
    const controller = new DashboardController({
      obter,
    } as unknown as DashboardService);

    await expect(
      controller.obter(requisicao('/api/dashboard/2'), '5'),
    ).resolves.toBe(RESPOSTA);

    expect(obter).toHaveBeenCalledWith('/api/dashboard/2', '5');
  });

  it('repassa indefinido quando a janela de dias nao e informada', async () => {
    const obter = jest.fn().mockResolvedValue(RESPOSTA);
    const controller = new DashboardController({
      obter,
    } as unknown as DashboardService);

    await controller.obter(requisicao('/api/dashboard/2'));

    expect(obter).toHaveBeenCalledWith('/api/dashboard/2', undefined);
  });
});
