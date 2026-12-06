import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../src/app.module';
import { criarAdaptadorHttp } from '../../src/common/roteamento';
import { DatabaseService } from '../../src/database/database.service';
import { registrarConsulta } from '../../src/observabilidade/contexto-requisicao';

export async function criarAppComBancoFalso(
  query: jest.Mock,
): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(DatabaseService)
    .useValue({
      query: (...argumentos: unknown[]) => {
        registrarConsulta(0);
        return query(...argumentos);
      },
      queriesExecuted: 0,
    })
    .compile();

  const app = moduleRef.createNestApplication(criarAdaptadorHttp());
  await app.init();
  return app;
}

export async function criarAppComBancoReal(): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app = moduleRef.createNestApplication(criarAdaptadorHttp());
  await app.init();
  return app;
}

export async function planoDeExecucao(
  app: INestApplication,
  sql: string,
): Promise<string> {
  const resultado = await app
    .get(DatabaseService)
    .query<{ 'QUERY PLAN': string }>(`EXPLAIN ${sql}`);
  return resultado.rows.map((linha) => linha['QUERY PLAN']).join('\n');
}

export async function nomesDeIndices(
  app: INestApplication,
  tabelas: string[],
): Promise<string[]> {
  const lista = tabelas.map((tabela) => `'${tabela}'`).join(', ');
  const resultado = await app
    .get(DatabaseService)
    .query<{ indexname: string }>(
      `SELECT indexname FROM pg_indexes WHERE tablename IN (${lista})`,
    );
  return resultado.rows.map((linha) => linha.indexname);
}
