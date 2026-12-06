export interface DatabaseConfig {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
  poolMax: number;
  connectionTimeoutMillis: number;
}

export const NIVEIS_DE_LOG = [
  'fatal',
  'error',
  'warn',
  'info',
  'debug',
  'trace',
  'silent',
] as const;

export type NivelDeLog = (typeof NIVEIS_DE_LOG)[number];

export interface LogConfig {
  nivel: NivelDeLog;
}

const DEFAULT_SERVER_PORT = 3300;

function textOr(value: string | undefined, fallback: string): string {
  const trimmed = value?.trim();
  return trimmed ? trimmed : fallback;
}

function positiveIntOr(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value?.trim() ?? '', 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export function loadServerPort(env: NodeJS.ProcessEnv = process.env): number {
  return positiveIntOr(env.PORT, DEFAULT_SERVER_PORT);
}

export function loadDatabaseConfig(
  env: NodeJS.ProcessEnv = process.env,
): DatabaseConfig {
  return {
    host: textOr(env.PGR_DB_HOST, 'localhost'),
    port: positiveIntOr(env.PGR_DB_PORT, 55432),
    database: textOr(env.PGR_DB_NAME, 'pgr_teste'),
    user: textOr(env.PGR_DB_USER, 'pgr_dev'),
    password: textOr(env.PGR_DB_PASSWORD, 'pgr_dev_password'),
    poolMax: positiveIntOr(env.PGR_DB_POOL_MAX, 20),
    connectionTimeoutMillis: positiveIntOr(
      env.PGR_DB_CONNECTION_TIMEOUT_MS,
      3000,
    ),
  };
}

export function loadLogConfig(env: NodeJS.ProcessEnv = process.env): LogConfig {
  const informado = env.LOG_LEVEL?.trim().toLowerCase();
  const nivel = NIVEIS_DE_LOG.find((candidato) => candidato === informado);
  return { nivel: nivel ?? 'info' };
}

export interface TelemetriaConfig {
  endpoint: string;
  servico: string;
  ambiente: string;
  intervaloMetricasMs: number;
}

function semBarraFinal(valor: string): string {
  let fim = valor.length;
  while (fim > 0 && valor[fim - 1] === '/') {
    fim--;
  }
  return valor.slice(0, fim);
}

export function loadTelemetriaConfig(
  env: NodeJS.ProcessEnv = process.env,
): TelemetriaConfig | null {
  const endpoint = semBarraFinal(env.OTEL_EXPORTER_OTLP_ENDPOINT?.trim() ?? '');
  if (env.OTEL_SDK_DISABLED?.trim().toLowerCase() === 'true' || !endpoint) {
    return null;
  }
  return {
    endpoint,
    servico: textOr(env.OTEL_SERVICE_NAME, 'pgr-api'),
    ambiente: textOr(env.PGR_AMBIENTE, 'local'),
    intervaloMetricasMs: positiveIntOr(env.OTEL_METRIC_EXPORT_INTERVAL, 15000),
  };
}
