import { INestApplication, Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { criarAdaptadorHttp } from '../src/common/roteamento';
import { DatabaseService } from '../src/database/database.service';
import { ErrorsTestController } from './support/errors-test.controller';

describe('Tratamento de erros (integracao)', () => {
  let app: INestApplication;
  let loggerError: jest.SpyInstance;
  const query = jest.fn();

  beforeAll(async () => {
    loggerError = jest.spyOn(Logger.prototype, 'error').mockImplementation();

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [ErrorsTestController],
    })
      .overrideProvider(DatabaseService)
      .useValue({ query, queriesExecuted: 0 })
      .compile();

    app = moduleRef.createNestApplication(criarAdaptadorHttp());
    await app.init();
  });

  beforeEach(() => {
    loggerError.mockClear();
  });

  afterAll(async () => {
    await app.close();
    jest.restoreAllMocks();
  });

  describe('rota inexistente e metodo nao permitido', () => {
    it('GET em rota inexistente responde 404 no formato do legado', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/rota-que-nao-existe')
        .expect(404);

      expect(res.headers['content-type']).toMatch(/application\/json/);
      expect(res.body).toEqual({
        erro: 'Rota não encontrada',
        caminho: '/api/rota-que-nao-existe',
      });
    });

    it.each(['/API/PIAPS', '/api/Piaps', '/Health', '/Api/dashboard/2'])(
      'caminho com maiusculas diferentes (%s) responde 404, como o legado',
      async (caminho) => {
        const res = await request(app.getHttpServer()).get(caminho).expect(404);

        expect(res.body).toEqual({ erro: 'Rota não encontrada', caminho });
      },
    );

    it('o caminho informado nao inclui a query string', async () => {
      const res = await request(app.getHttpServer())
        .get('/inexistente?plantaId=1')
        .expect(404);

      expect(res.body.caminho).toBe('/inexistente');
    });

    it.each(['post', 'put', 'patch', 'delete'] as const)(
      '%s em rota existente responde 405',
      async (metodo) => {
        const res = await request(app.getHttpServer())
          [metodo]('/health')
          .expect(405);

        expect(res.body).toEqual({
          erro: 'Método não permitido',
          metodo_recebido: metodo.toUpperCase(),
        });
      },
    );

    it('metodo diferente de GET em rota inexistente tambem responde 405', async () => {
      const res = await request(app.getHttpServer())
        .post('/rota-que-nao-existe')
        .expect(405);

      expect(res.body).toEqual({
        erro: 'Método não permitido',
        metodo_recebido: 'POST',
      });
    });

    it('barra final continua resolvendo a rota existente', async () => {
      query.mockResolvedValueOnce({ rows: [{ ok: 1 }] });

      await request(app.getHttpServer()).get('/health/').expect(200);
    });
  });

  describe('erros do dominio e HTTP', () => {
    it('repassa o corpo de um erro 400 do dominio', async () => {
      const res = await request(app.getHttpServer())
        .get('/teste-erros/dominio')
        .expect(400);

      expect(res.body).toEqual({
        erro: 'plantaId inválido',
        valor_recebido: 'abc',
      });
    });

    it('repassa o corpo de um erro 404 de recurso do dominio', async () => {
      const res = await request(app.getHttpServer())
        .get('/teste-erros/nao-encontrado')
        .expect(404);

      expect(res.body).toEqual({ erro: 'Reunião não encontrada' });
    });

    it('troca o texto padrao em ingles por mensagem amigavel', async () => {
      const res = await request(app.getHttpServer())
        .get('/teste-erros/http-padrao')
        .expect(400);

      expect(res.body.erro).toBe('Requisição inválida');
      expect(res.body.detalhe).toContain('Verifique os dados enviados');
      expect(JSON.stringify(res.body)).not.toMatch(/bad request/i);
    });

    it('lista as mensagens de validacao', async () => {
      const res = await request(app.getHttpServer())
        .get('/teste-erros/validacao')
        .expect(400);

      expect(res.body.mensagens).toEqual([
        'plantaId deve ser numérico',
        'nivel deve ser N1 a N5',
      ]);
    });

    it('mapeia 403 para mensagem amigavel', async () => {
      const res = await request(app.getHttpServer())
        .get('/teste-erros/proibido')
        .expect(403);

      expect(res.body.erro).toBe('Acesso negado');
    });

    it('mapeia erros com status HTTP que nao sao HttpException', async () => {
      const res = await request(app.getHttpServer())
        .get('/teste-erros/http-like')
        .expect(413);

      expect(res.body.erro).toBe('Conteúdo muito grande');
      expect(loggerError).not.toHaveBeenCalled();
    });
  });

  describe('erros inesperados e de banco de dados', () => {
    it('erro inesperado responde 500 sem vazar a mensagem interna', async () => {
      const res = await request(app.getHttpServer())
        .get('/teste-erros/inesperado')
        .expect(500);

      expect(res.body).toEqual({
        erro: 'Erro interno',
        detalhe:
          'Não foi possível processar sua solicitação. Tente novamente em instantes.',
      });
      expect(JSON.stringify(res.body)).not.toContain('pgr_dev');
    });

    it('registra a causa real no log do servidor', async () => {
      await request(app.getHttpServer())
        .get('/teste-erros/inesperado')
        .expect(500);

      expect(loggerError).toHaveBeenCalledTimes(1);
      expect(loggerError.mock.calls[0][0]).toContain(
        'GET /teste-erros/inesperado -> 500',
      );
      expect(loggerError.mock.calls[0][0]).toContain('pgr_dev');
    });

    it('valor lancado que nao e Error tambem responde 500 amigavel', async () => {
      const res = await request(app.getHttpServer())
        .get('/teste-erros/texto')
        .expect(500);

      expect(res.body.erro).toBe('Erro interno');
      expect(JSON.stringify(res.body)).not.toContain('texto puro');
    });

    it('banco indisponivel responde mensagem especifica', async () => {
      const res = await request(app.getHttpServer())
        .get('/teste-erros/banco-indisponivel')
        .expect(500);

      expect(res.body).toEqual({
        erro: 'Banco de dados indisponível',
        detalhe:
          'Não foi possível acessar o banco de dados no momento. Tente novamente em instantes.',
      });
    });

    it('timeout de consulta responde mensagem especifica', async () => {
      const res = await request(app.getHttpServer())
        .get('/teste-erros/banco-timeout')
        .expect(500);

      expect(res.body.erro).toBe('Consulta demorou demais');
      expect(JSON.stringify(res.body)).not.toContain('statement timeout');
    });

    it('dado invalido no banco responde 400 sem expor a consulta', async () => {
      const res = await request(app.getHttpServer())
        .get('/teste-erros/banco-parametro')
        .expect(400);

      expect(res.body.erro).toBe('Parâmetro inválido');
      expect(JSON.stringify(res.body)).not.toContain('bigint');
    });
  });

  describe('GET /health', () => {
    it('continua respondendo 500 amigavel quando o banco falha', async () => {
      query.mockRejectedValueOnce(
        Object.assign(new Error(''), { code: 'ECONNREFUSED' }),
      );

      const res = await request(app.getHttpServer()).get('/health').expect(500);

      expect(res.body).toEqual({
        status: 'erro',
        servico: 'cr-digital-legado',
        banco: 'offline',
        detalhe: 'ECONNREFUSED',
      });
    });
  });
});
