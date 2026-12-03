import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';

// Mesmo identificador do legado: o contrato da resposta deve ser identico.
const SERVICO = 'cr-digital-legado';

export interface HealthOk {
  status: 'ok';
  servico: string;
  banco: 'postgres';
  ultimaRequisicaoEm: string;
  consultasAcumuladas: number;
}

export interface HealthErro {
  status: 'erro';
  servico: string;
  banco: 'offline';
  detalhe: string;
}

export type HealthResult = HealthOk | HealthErro;

@Injectable()
export class HealthService {
  constructor(private readonly database: DatabaseService) {}

  async check(): Promise<HealthResult> {
    try {
      const result = await this.database.query<{ ok: number }>(
        'SELECT 1 AS ok',
      );

      if (result.rows[0]?.ok !== 1) {
        throw new Error('Falha ao verificar banco');
      }

      return {
        status: 'ok',
        servico: SERVICO,
        banco: 'postgres',
        ultimaRequisicaoEm: new Date().toISOString(),
        consultasAcumuladas: this.database.queriesExecuted,
      };
    } catch (error) {
      return {
        status: 'erro',
        servico: SERVICO,
        banco: 'offline',
        detalhe: this.describeError(error),
      };
    }
  }

  // Erros de conexao recusada (ex.: AggregateError) chegam com message vazia.
  private describeError(error: unknown): string {
    if (error instanceof Error) {
      const code = (error as NodeJS.ErrnoException).code;
      return error.message || code || error.name;
    }
    return 'Falha ao verificar banco';
  }
}
