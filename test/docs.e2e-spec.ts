import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { DatabaseService } from '../src/database/database.service';
import { configurarDocumentacao } from '../src/docs/documentacao';

describe('Documentacao da API (integracao)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DatabaseService)
      .useValue({ query: jest.fn(), queriesExecuted: 0 })
      .compile();

    app = moduleRef.createNestApplication();
    configurarDocumentacao(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET / serve a pagina inicial com o link para a documentacao', async () => {
    const res = await request(app.getHttpServer()).get('/').expect(200);

    expect(res.headers['content-type']).toMatch(/text\/html/);
    expect(res.text).toContain('href="/docs"');
  });

  it('metodo diferente de GET em / responde 405 como nas demais rotas', async () => {
    const res = await request(app.getHttpServer()).post('/').expect(405);

    expect(res.body).toEqual({
      erro: 'Método não permitido',
      metodo_recebido: 'POST',
    });
  });

  it('GET /docs serve a documentacao do Scalar', async () => {
    const res = await request(app.getHttpServer()).get('/docs').expect(200);

    expect(res.text.toLowerCase()).toContain('scalar');
  });

  it('GET /docs/ com barra final tambem funciona', async () => {
    await request(app.getHttpServer()).get('/docs/').expect(200);
  });

  it('metodo diferente de GET em /docs responde 405 como nas demais rotas', async () => {
    const res = await request(app.getHttpServer()).post('/docs').expect(405);

    expect(res.body).toEqual({
      erro: 'Método não permitido',
      metodo_recebido: 'POST',
    });
  });

  it('todas as rotas reais da aplicacao estao documentadas', async () => {
    const res = await request(app.getHttpServer())
      .get('/docs-json')
      .expect(200);

    expect(
      Object.keys(res.body.paths).sort((a, b) => a.localeCompare(b)),
    ).toEqual([
      '/api/dashboard/{plantaId}',
      '/api/escalonamentos',
      '/api/piaps',
      '/api/reunioes',
      '/api/reunioes/{id}/resumo',
      '/health',
    ]);
  });

  it('a documentacao nao altera o contrato de rota inexistente', async () => {
    const res = await request(app.getHttpServer())
      .get('/docs-inexistente')
      .expect(404);

    expect(res.body).toEqual({
      erro: 'Rota não encontrada',
      caminho: '/docs-inexistente',
    });
  });

  it('a documentacao nao altera o contrato das rotas existentes', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/escalonamentos')
      .expect(405);

    expect(res.body).toEqual({
      erro: 'Método não permitido',
      metodo_recebido: 'POST',
    });
  });
});
