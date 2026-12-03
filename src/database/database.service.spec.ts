import { Logger } from '@nestjs/common';
import { Pool } from 'pg';
import { DatabaseService } from './database.service';

const mockPool = {
  on: jest.fn(),
  query: jest.fn(),
  end: jest.fn(),
};

jest.mock('pg', () => ({
  Pool: jest.fn().mockImplementation(() => mockPool),
}));

const ENVS = [
  'PGR_DB_HOST',
  'PGR_DB_PORT',
  'PGR_DB_NAME',
  'PGR_DB_USER',
  'PGR_DB_PASSWORD',
  'PGR_DB_POOL_MAX',
  'PGR_DB_CONNECTION_TIMEOUT_MS',
];

describe('DatabaseService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    for (const nome of ENVS) {
      delete process.env[nome];
    }
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('cria o pool com os padroes do legado quando nao ha envs', () => {
    new DatabaseService();

    expect(Pool).toHaveBeenCalledTimes(1);
    expect(Pool).toHaveBeenCalledWith({
      host: 'localhost',
      port: 55432,
      database: 'pgr_teste',
      user: 'pgr_dev',
      password: 'pgr_dev_password',
      max: 20,
      connectionTimeoutMillis: 3000,
    });
  });

  it('cria o pool com os valores das variaveis de ambiente', () => {
    process.env.PGR_DB_HOST = 'banco.interno';
    process.env.PGR_DB_PORT = '5432';
    process.env.PGR_DB_NAME = 'outro';
    process.env.PGR_DB_USER = 'usuario';
    process.env.PGR_DB_PASSWORD = 'segredo';
    process.env.PGR_DB_POOL_MAX = '7';
    process.env.PGR_DB_CONNECTION_TIMEOUT_MS = '1200';

    new DatabaseService();

    expect(Pool).toHaveBeenCalledWith({
      host: 'banco.interno',
      port: 5432,
      database: 'outro',
      user: 'usuario',
      password: 'segredo',
      max: 7,
      connectionTimeoutMillis: 1200,
    });
  });

  it('registra o handler de erro do pool para nao derrubar o processo', () => {
    const loggerError = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation();
    new DatabaseService();

    expect(mockPool.on).toHaveBeenCalledWith('error', expect.any(Function));

    const handler = mockPool.on.mock.calls[0][1] as (erro: Error) => void;
    handler(new Error('conexao ociosa caiu'));

    expect(loggerError).toHaveBeenCalledWith(
      'Erro em conexao ociosa do pool: conexao ociosa caiu',
    );
  });

  it('executa a consulta no pool repassando texto e parametros', async () => {
    const resultado = { rows: [{ id: 1 }] };
    mockPool.query.mockResolvedValue(resultado);
    const service = new DatabaseService();

    await expect(
      service.query('SELECT * FROM planta WHERE id = $1', [1]),
    ).resolves.toBe(resultado);

    expect(mockPool.query).toHaveBeenCalledWith(
      'SELECT * FROM planta WHERE id = $1',
      [1],
    );
  });

  it('usa lista de parametros vazia quando nenhuma e informada', async () => {
    mockPool.query.mockResolvedValue({ rows: [] });
    const service = new DatabaseService();

    await service.query('SELECT 1');

    expect(mockPool.query).toHaveBeenCalledWith('SELECT 1', []);
  });

  it('conta as consultas executadas, inclusive as que falham', async () => {
    mockPool.query
      .mockResolvedValueOnce({ rows: [] })
      .mockRejectedValueOnce(new Error('falhou'));
    const service = new DatabaseService();

    expect(service.queriesExecuted).toBe(0);

    await service.query('SELECT 1');
    await expect(service.query('SELECT 2')).rejects.toThrow('falhou');

    expect(service.queriesExecuted).toBe(2);
  });

  it('encerra o pool ao destruir o modulo', async () => {
    mockPool.end.mockResolvedValue(undefined);
    const service = new DatabaseService();

    await service.onModuleDestroy();

    expect(mockPool.end).toHaveBeenCalledTimes(1);
  });
});
