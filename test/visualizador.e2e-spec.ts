import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { DatabaseService } from '../src/database/database.service';
import { configurarDocumentacao } from '../src/docs/documentacao';

describe('Visualizador de respostas (integracao)', () => {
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
    configurarDocumentacao(app);
    await app.listen(0, '127.0.0.1');
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    query.mockReset();
    query.mockResolvedValue({ rows: [{ ok: 1 }] });
  });

  it('mostra a resposta real da rota, formatada e colorida', async () => {
    const res = await request(app.getHttpServer())
      .get('/visualizar')
      .query({ rota: '/health' })
      .expect(200);

    expect(res.headers['content-type']).toMatch(/text\/html/);
    expect(res.text).toContain('<title>GET /health - CR Digital</title>');
    expect(res.text).toContain('<span class="selo sucesso">200</span>');
    expect(res.text).toContain(
      '<span class="chave">&quot;status&quot;</span>: <span class="texto">&quot;ok&quot;</span>',
    );
    expect(res.text).toContain(
      '<span class="chave">&quot;consultasAcumuladas&quot;</span>: <span class="numero">3</span>',
    );
    expect(res.text).toContain('<a href="/health">Abrir JSON bruto</a>');
  });

  it('mostra tambem respostas de erro da API, com o status colorido', async () => {
    const res = await request(app.getHttpServer())
      .get('/visualizar')
      .query({ rota: '/api/rota-inexistente' })
      .expect(200);

    expect(res.text).toContain('<span class="selo cliente">404</span>');
    expect(res.text).toContain('&quot;Rota não encontrada&quot;');
  });

  it('a rota consultada continua devolvendo o JSON cru do contrato', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);

    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.body.status).toBe('ok');
  });

  it('recusa rota fora da API com 400 e mensagem amigavel', async () => {
    const res = await request(app.getHttpServer())
      .get('/visualizar')
      .query({ rota: 'https://exemplo.com/' })
      .expect(400);

    expect(res.headers['content-type']).toMatch(/text\/html/);
    expect(res.text).toContain('Informe uma rota da API');
  });

  it('sem rota mostra o formulario', async () => {
    const res = await request(app.getHttpServer())
      .get('/visualizar')
      .expect(200);

    expect(res.text).toContain('Digite uma rota da API');
  });

  it('os links da pagina inicial abrem o visualizador', async () => {
    const inicial = await request(app.getHttpServer()).get('/').expect(200);
    const links = [
      ...inicial.text.matchAll(/href="(\/visualizar\?rota=[^"]+)"/g),
    ].map((m) => m[1]);

    expect(links).toHaveLength(6);
    expect(links).toContain('/visualizar?rota=%2Fapi%2Freunioes%2F5%2Fresumo');
  });

  it('metodo diferente de GET em /visualizar responde 405', async () => {
    const res = await request(app.getHttpServer())
      .post('/visualizar')
      .expect(405);

    expect(res.body).toEqual({
      erro: 'Método não permitido',
      metodo_recebido: 'POST',
    });
  });

  it('o visualizador nao aparece no documento OpenAPI', async () => {
    const res = await request(app.getHttpServer()).get('/docs-json');

    expect(Object.keys(res.body.paths)).not.toContain('/visualizar');
  });
});
