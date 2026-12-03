import { loadDatabaseConfig, loadServerPort } from './app.config';

describe('app.config', () => {
  describe('loadServerPort', () => {
    it('usa 3300 por padrao', () => {
      expect(loadServerPort({})).toBe(3300);
    });

    it('le a porta de PORT', () => {
      expect(loadServerPort({ PORT: '4000' })).toBe(4000);
    });

    it.each(['abc', '0', '-5', '   ', ''])(
      'ignora PORT invalida (%p) e usa o padrao',
      (valor) => {
        expect(loadServerPort({ PORT: valor })).toBe(3300);
      },
    );
  });

  describe('loadDatabaseConfig', () => {
    it('usa os mesmos padroes do legado', () => {
      expect(loadDatabaseConfig({})).toEqual({
        host: 'localhost',
        port: 55432,
        database: 'pgr_teste',
        user: 'pgr_dev',
        password: 'pgr_dev_password',
        poolMax: 20,
        connectionTimeoutMillis: 3000,
      });
    });

    it('le as variaveis PGR_DB_* e remove espacos', () => {
      const config = loadDatabaseConfig({
        PGR_DB_HOST: ' db.interno ',
        PGR_DB_PORT: '5432',
        PGR_DB_NAME: 'outro',
        PGR_DB_USER: 'usuario',
        PGR_DB_PASSWORD: 'segredo',
        PGR_DB_POOL_MAX: '5',
        PGR_DB_CONNECTION_TIMEOUT_MS: '1500',
      });

      expect(config).toEqual({
        host: 'db.interno',
        port: 5432,
        database: 'outro',
        user: 'usuario',
        password: 'segredo',
        poolMax: 5,
        connectionTimeoutMillis: 1500,
      });
    });

    it('cai no padrao quando o valor e vazio ou invalido', () => {
      const config = loadDatabaseConfig({
        PGR_DB_HOST: '   ',
        PGR_DB_PORT: 'xyz',
        PGR_DB_POOL_MAX: '-1',
      });

      expect(config.host).toBe('localhost');
      expect(config.port).toBe(55432);
      expect(config.poolMax).toBe(20);
    });
  });
});
