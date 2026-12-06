import {
  loadDatabaseConfig,
  loadLogConfig,
  loadServerPort,
  loadTelemetriaConfig,
} from './app.config';

describe('app.config', () => {
  describe('loadServerPort', () => {
    it('usa 3300 por padrao', () => {
      expect(loadServerPort({})).toBe(3300);
    });

    it('le a porta de PORT', () => {
      expect(loadServerPort({ PORT: '4000' })).toBe(4000);
    });

    it('le de process.env quando nenhum ambiente e informado', () => {
      const original = process.env.PORT;
      process.env.PORT = '4321';

      try {
        expect(loadServerPort()).toBe(4321);
      } finally {
        if (original === undefined) {
          delete process.env.PORT;
        } else {
          process.env.PORT = original;
        }
      }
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

    it('le de process.env quando nenhum ambiente e informado', () => {
      const original = process.env.PGR_DB_NAME;
      process.env.PGR_DB_NAME = 'banco_do_processo';

      try {
        expect(loadDatabaseConfig().database).toBe('banco_do_processo');
      } finally {
        if (original === undefined) {
          delete process.env.PGR_DB_NAME;
        } else {
          process.env.PGR_DB_NAME = original;
        }
      }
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

  describe('loadLogConfig', () => {
    it('usa info por padrao', () => {
      expect(loadLogConfig({})).toEqual({ nivel: 'info' });
    });

    it.each(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])(
      'aceita o nivel %s',
      (nivel) => {
        expect(loadLogConfig({ LOG_LEVEL: nivel })).toEqual({ nivel });
      },
    );

    it('ignora maiusculas e espacos', () => {
      expect(loadLogConfig({ LOG_LEVEL: '  DEBUG ' })).toEqual({
        nivel: 'debug',
      });
    });

    it('cai em info quando o nivel e invalido', () => {
      expect(loadLogConfig({ LOG_LEVEL: 'barulhento' })).toEqual({
        nivel: 'info',
      });
    });

    it('le de process.env quando nenhum ambiente e informado', () => {
      const original = process.env.LOG_LEVEL;
      process.env.LOG_LEVEL = 'warn';

      try {
        expect(loadLogConfig()).toEqual({ nivel: 'warn' });
      } finally {
        if (original === undefined) {
          delete process.env.LOG_LEVEL;
        } else {
          process.env.LOG_LEVEL = original;
        }
      }
    });
  });

  describe('loadTelemetriaConfig', () => {
    it('le do ambiente do processo por padrao', () => {
      const anterior = process.env.OTEL_EXPORTER_OTLP_ENDPOINT;
      process.env.OTEL_EXPORTER_OTLP_ENDPOINT = 'http://coletor:4318';
      try {
        expect(loadTelemetriaConfig()?.endpoint).toBe('http://coletor:4318');
      } finally {
        if (anterior === undefined) {
          delete process.env.OTEL_EXPORTER_OTLP_ENDPOINT;
        } else {
          process.env.OTEL_EXPORTER_OTLP_ENDPOINT = anterior;
        }
      }
    });

    it('fica desligada sem endpoint OTLP', () => {
      expect(loadTelemetriaConfig({})).toBeNull();
      expect(
        loadTelemetriaConfig({ OTEL_EXPORTER_OTLP_ENDPOINT: '  ' }),
      ).toBeNull();
      expect(
        loadTelemetriaConfig({ OTEL_EXPORTER_OTLP_ENDPOINT: '///' }),
      ).toBeNull();
    });

    it.each(['true', 'TRUE', ' true '])(
      'fica desligada com OTEL_SDK_DISABLED=%p mesmo com endpoint',
      (valor) => {
        expect(
          loadTelemetriaConfig({
            OTEL_EXPORTER_OTLP_ENDPOINT: 'http://coletor:4318',
            OTEL_SDK_DISABLED: valor,
          }),
        ).toBeNull();
      },
    );

    it('usa os padroes quando so o endpoint e informado, sem barra final', () => {
      expect(
        loadTelemetriaConfig({
          OTEL_EXPORTER_OTLP_ENDPOINT: ' http://coletor:4318// ',
          OTEL_SDK_DISABLED: 'false',
        }),
      ).toEqual({
        endpoint: 'http://coletor:4318',
        servico: 'pgr-api',
        ambiente: 'local',
        intervaloMetricasMs: 15000,
      });
    });

    it('aceita nome do servico, ambiente e intervalo das metricas', () => {
      expect(
        loadTelemetriaConfig({
          OTEL_EXPORTER_OTLP_ENDPOINT: 'http://coletor:4318',
          OTEL_SERVICE_NAME: 'pgr-api-vps',
          PGR_AMBIENTE: 'producao',
          OTEL_METRIC_EXPORT_INTERVAL: '30000',
        }),
      ).toEqual({
        endpoint: 'http://coletor:4318',
        servico: 'pgr-api-vps',
        ambiente: 'producao',
        intervaloMetricasMs: 30000,
      });
    });
  });
});
