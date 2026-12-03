import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Pool, QueryResult, QueryResultRow } from 'pg';
import { loadDatabaseConfig } from '../config/app.config';

/**
 * Unico ponto de acesso ao PostgreSQL. Mantem um pool de conexoes
 * reutilizaveis (o legado abria uma conexao nova por consulta).
 */
@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private readonly pool: Pool;
  private totalQueries = 0;

  constructor() {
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

    // Sem este handler, um erro em conexao ociosa derruba o processo.
    this.pool.on('error', (error) => {
      this.logger.error(`Erro em conexao ociosa do pool: ${error.message}`);
    });
  }

  get queriesExecuted(): number {
    return this.totalQueries;
  }

  async query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params: unknown[] = [],
  ): Promise<QueryResult<T>> {
    this.totalQueries++;
    return this.pool.query<T>(text, params);
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}
