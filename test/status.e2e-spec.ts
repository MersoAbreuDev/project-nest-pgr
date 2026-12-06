import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { DatabaseService } from '../src/database/database.service';
import { configurarDocumentacao } from '../src/docs/documentacao';

describe('Pagina de status (integracao)', () => {
  let app: INestApplication;
  const query = jest.fn();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DatabaseService)
      .useValue({ query, queriesExecuted: 7 })
      .compile();

    app = moduleRef.createNestApplication();
    configurarDocumentacao(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    query.mockReset();
    query.mockResolvedValue({ rows: [{ ok: 1 }] });
  });

  it('GET /status serve a pagina com o estado e os graficos', async () => {
    const res = await request(app.getHttpServer()).get('/status').expect(200);

    expect(res.headers['content-type']).toMatch(/text\/html/);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.text).toContain('<strong>Operacional</strong>');
    expect(res.text).toContain('<h2>Requisições</h2>');
    expect(res.text).toContain('<h2>Tempo de resposta</h2>');
    expect(res.text).toContain('7 consultas SQL');
  });

  it('refleta no grafico as requisicoes feitas a API', async () => {
    await request(app.getHttpServer()).get('/health').expect(200);
    await request(app.getHttpServer()).get('/rota-que-nao-existe').expect(404);

    const res = await request(app.getHttpServer()).get('/status').expect(200);

    expect(res.text).toContain('1 erros 4xx');
    expect(res.text).not.toContain('Sem requisições neste período');
  });

  it('nao conta a propria pagina de status nas requisicoes', async () => {
    const primeira = await request(app.getHttpServer()).get('/status');
    const segunda = await request(app.getHttpServer()).get('/status');

    const total = (html: string) =>
      /<span>Requisições<\/span><strong>(\d+)<\/strong>/.exec(html)?.[1];
    expect(total(segunda.text)).toBe(total(primeira.text));
  });

  it('aceita a janela de 24 horas e ignora janela invalida', async () => {
    const longa = await request(app.getHttpServer())
      .get('/status?janela=24h')
      .expect(200);
    const invalida = await request(app.getHttpServer())
      .get('/status?janela=abc')
      .expect(200);

    expect(longa.text).toContain('href="/status?janela=24h" class="ativa"');
    expect(invalida.text).toContain('href="/status?janela=1h" class="ativa"');
  });

  it('mostra fora do ar quando o banco nao responde', async () => {
    query.mockRejectedValue(new Error('connection refused'));

    const res = await request(app.getHttpServer()).get('/status').expect(200);

    expect(res.text).toContain('class="cartao estado fora"');
  });

  it('metodo diferente de GET em /status responde 405 como nas demais rotas', async () => {
    const res = await request(app.getHttpServer()).post('/status').expect(405);

    expect(res.body).toEqual({
      erro: 'Método não permitido',
      metodo_recebido: 'POST',
    });
  });

  it('a pagina de status nao aparece no documento OpenAPI', async () => {
    const res = await request(app.getHttpServer()).get('/docs-json');

    expect(Object.keys(res.body.paths)).not.toContain('/status');
  });
});
