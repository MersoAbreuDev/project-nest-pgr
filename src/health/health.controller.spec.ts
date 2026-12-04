import type { Response } from 'express';
import { HealthController } from './health.controller';
import { HealthResult, HealthService } from './health.service';

function criarController(resultado: HealthResult) {
  const check = jest.fn().mockResolvedValue(resultado);
  const controller = new HealthController({
    check,
  } as unknown as HealthService);
  const res = { status: jest.fn() } as unknown as Response;
  return { controller, res, check };
}

describe('HealthController', () => {
  it('responde 200 e devolve o corpo quando o banco esta no ar', async () => {
    const ok: HealthResult = {
      status: 'ok',
      servico: 'cr-digital-legado',
      banco: 'postgres',
      ultimaRequisicaoEm: '2026-12-03T22:00:00.000Z',
      consultasAcumuladas: 1,
    };
    const { controller, res, check } = criarController(ok);

    await expect(controller.check(res)).resolves.toBe(ok);

    expect(check).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('responde 500 e devolve o corpo quando o banco esta fora', async () => {
    const erro: HealthResult = {
      status: 'erro',
      servico: 'cr-digital-legado',
      banco: 'offline',
      detalhe: 'ECONNREFUSED',
    };
    const { controller, res } = criarController(erro);

    await expect(controller.check(res)).resolves.toBe(erro);

    expect(res.status).toHaveBeenCalledWith(500);
  });
});
