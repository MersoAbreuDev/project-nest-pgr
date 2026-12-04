import { DatabaseService } from '../database/database.service';
import { HealthService } from './health.service';

function criarService(query: jest.Mock, queriesExecuted = 1) {
  const database = { query, queriesExecuted } as unknown as DatabaseService;
  return new HealthService(database);
}

describe('HealthService', () => {
  it('retorna status ok quando o banco responde SELECT 1', async () => {
    const query = jest.fn().mockResolvedValue({ rows: [{ ok: 1 }] });
    const service = criarService(query, 7);

    const result = await service.check();

    expect(query).toHaveBeenCalledWith('SELECT 1 AS ok', [], 'health.ping');
    expect(result).toEqual({
      status: 'ok',
      servico: 'cr-digital-legado',
      banco: 'postgres',
      ultimaRequisicaoEm: expect.stringMatching(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/,
      ),
      consultasAcumuladas: 7,
    });
  });

  it('retorna erro/offline quando a consulta falha', async () => {
    const query = jest.fn().mockRejectedValue(new Error('timeout'));
    const service = criarService(query);

    await expect(service.check()).resolves.toEqual({
      status: 'erro',
      servico: 'cr-digital-legado',
      banco: 'offline',
      detalhe: 'timeout',
    });
  });

  it('usa o codigo do erro quando a mensagem vem vazia (conexao recusada)', async () => {
    const erro = Object.assign(new Error(''), { code: 'ECONNREFUSED' });
    const service = criarService(jest.fn().mockRejectedValue(erro));

    const result = await service.check();

    expect(result).toMatchObject({
      status: 'erro',
      banco: 'offline',
      detalhe: 'ECONNREFUSED',
    });
  });

  it('usa o nome do erro quando nao ha mensagem nem codigo', async () => {
    const service = criarService(
      jest.fn().mockRejectedValue(new TypeError('')),
    );

    await expect(service.check()).resolves.toMatchObject({
      status: 'erro',
      detalhe: 'TypeError',
    });
  });

  it('retorna erro quando o banco responde algo diferente de 1', async () => {
    const service = criarService(
      jest.fn().mockResolvedValue({ rows: [{ ok: 2 }] }),
    );

    await expect(service.check()).resolves.toMatchObject({
      status: 'erro',
      detalhe: 'Falha ao verificar banco',
    });
  });

  it('retorna erro quando nao vem nenhuma linha', async () => {
    const service = criarService(jest.fn().mockResolvedValue({ rows: [] }));

    await expect(service.check()).resolves.toMatchObject({
      status: 'erro',
      banco: 'offline',
    });
  });

  it('trata rejeicao que nao e instancia de Error', async () => {
    const service = criarService(jest.fn().mockRejectedValue('falhou'));

    await expect(service.check()).resolves.toMatchObject({
      status: 'erro',
      detalhe: 'Falha ao verificar banco',
    });
  });
});
