import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { DatabaseService } from '../src/database/database.service';

describe('GET /health (e2e)', () => {
  let app: INestApplication;
  const query = jest.fn();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DatabaseService)
      .useValue({ query, queriesExecuted: 3 })
      .compile();

    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('200 com o contrato do legado quando o banco esta no ar', async () => {
    query.mockResolvedValueOnce({ rows: [{ ok: 1 }] });

    const res = await request(app.getHttpServer()).get('/health').expect(200);

    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.body).toEqual({
      status: 'ok',
      servico: 'cr-digital-legado',
      banco: 'postgres',
      ultimaRequisicaoEm: expect.any(String),
      consultasAcumuladas: 3,
    });
  });

  it('500 com banco offline quando a consulta falha', async () => {
    query.mockRejectedValueOnce(new Error('connect ECONNREFUSED'));

    const res = await request(app.getHttpServer()).get('/health').expect(500);

    expect(res.body).toEqual({
      status: 'erro',
      servico: 'cr-digital-legado',
      banco: 'offline',
      detalhe: 'connect ECONNREFUSED',
    });
  });
});
