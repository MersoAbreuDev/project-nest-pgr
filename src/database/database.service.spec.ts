import { Logger } from '@nestjs/common';
import { Pool } from 'pg';
import { Telemetria } from '../observabilidade/telemetria';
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

const medirConsulta = jest.fn(
  (_nome: string, _texto: string, executar: () => Promise<unknown>) =>
    executar(),
);
const observarPool = jest.fn();

function criarService(): DatabaseService {
  return new DatabaseService({
    medirConsulta,
    observarPool,
  } as unknown as Telemetria);
}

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
    criarService();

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

    criarService();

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
    criarService();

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
    const service = criarService();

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
    const service = criarService();

    await service.query('SELECT 1');

    expect(mockPool.query).toHaveBeenCalledWith('SELECT 1', []);
  });

  it('conta as consultas executadas, inclusive as que falham', async () => {
    mockPool.query
      .mockResolvedValueOnce({ rows: [] })
      .mockRejectedValueOnce(new Error('falhou'));
    const service = criarService();

    expect(service.queriesExecuted).toBe(0);

    await service.query('SELECT 1');
    await expect(service.query('SELECT 2')).rejects.toThrow('falhou');

    expect(service.queriesExecuted).toBe(2);
  });

  it('executa a consulta dentro da medicao de telemetria com o nome informado', async () => {
    mockPool.query.mockResolvedValue({ rows: [] });
    const service = criarService();

    await service.query('SELECT 1', [], 'saude.ping');
    await service.query('SELECT 2');

    expect(medirConsulta).toHaveBeenNthCalledWith(
      1,
      'saude.ping',
      'SELECT 1',
      expect.any(Function),
    );
    expect(medirConsulta).toHaveBeenNthCalledWith(
      2,
      'sql',
      'SELECT 2',
      expect.any(Function),
    );
  });

  it('expoe o estado do pool para a telemetria', () => {
    Object.assign(mockPool, { totalCount: 4, idleCount: 3, waitingCount: 1 });
    criarService();

    const ler = observarPool.mock.calls[0][0] as () => unknown;

    expect(ler()).toEqual({ total: 4, ocioso: 3, aguardando: 1 });
  });

  it('encerra o pool ao destruir o modulo', async () => {
    mockPool.end.mockResolvedValue(undefined);
    const service = criarService();

    await service.onModuleDestroy();

    expect(mockPool.end).toHaveBeenCalledTimes(1);
  });
});
