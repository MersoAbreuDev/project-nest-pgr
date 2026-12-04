import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Pool, QueryResult, QueryResultRow } from 'pg';
import { loadDatabaseConfig } from '../config/app.config';
import { Telemetria } from '../observabilidade/telemetria';

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private readonly pool: Pool;
  private totalQueries = 0;

  constructor(private readonly telemetria: Telemetria) {
    const config = loadDatabaseConfig();
    this.pool = new Pool({
      host: config.host,
      port: config.port,
      database: config.database,
      user: config.user,
      password: config.password,
      max: config.poolMax,
      connectionTimeoutMillis: config.connectionTimeoutMillis,
    });

    this.pool.on('error', (error) => {
      this.logger.error(`Erro em conexao ociosa do pool: ${error.message}`);
    });

    this.telemetria.observarPool(() => ({
      total: this.pool.totalCount,
      ocioso: this.pool.idleCount,
      aguardando: this.pool.waitingCount,
    }));
  }

  get queriesExecuted(): number {
    return this.totalQueries;
  }

  async query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params: unknown[] = [],
    nome = 'sql',
  ): Promise<QueryResult<T>> {
    this.totalQueries++;
    return this.telemetria.medirConsulta(nome, text, () =>
      this.pool.query<T>(text, params),
    );
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}
