import { INestApplication, Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { DatabaseService } from '../src/database/database.service';
import { registrarConsulta } from '../src/observabilidade/contexto-requisicao';
import { EscalonamentoRow } from '../src/escalonamentos/escalonamentos.types';

function linha(parcial: Partial<EscalonamentoRow> = {}): EscalonamentoRow {
  return {
    id: '5',
    piap_id: '4',
    nivel_origem: 'N4',
    nivel_destino: 'N5',
    campo_escalonado_id: '4',
    motivo: 'Subida N4->N5 do PIAP #4',
    criado_em: '2026-04-29 11:00:00',
    anterior_id: '4',
    anterior_nivel_origem: 'N3',
    anterior_nivel_destino: 'N4',
    piap_encontrado_id: '4',
    piap_problema: 'Desvio operacional #4',
    piap_status: 'EM_TRATATIVA',
    piap_planta_id: 8,
    ...parcial,
  };
}

describe('GET /api/escalonamentos (integracao, banco mockado)', () => {
  let app: INestApplication;
  const query = jest.fn();

  beforeAll(async () => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation();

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

    app = moduleRef.createNestApplication();
    await app.init();
  });

  beforeEach(() => {
    query.mockReset();
    query.mockResolvedValue({ rows: [linha()] });
  });

  afterAll(async () => {
    await app.close();
    jest.restoreAllMocks();
  });

  it('200 com o contrato do legado', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/escalonamentos')
      .expect(200);

    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.body).toEqual({
      total: 1,
      tempo_ms: expect.any(Number),
      consultas_sql: 1,
      itens: [
        {
          id: 5,
          piap_id: 4,
          nivel_origem: 'N4',
          nivel_destino: 'N5',
          campo_escalonado_id: 4,
          escalonamento_anterior: {
            id: 4,
            nivel_origem: 'N3',
            nivel_destino: 'N4',
          },
          motivo: 'Subida N4->N5 do PIAP #4',
          criado_em: '2026-04-29 11:00:00',
          piap_resumo: {
            problema: 'Desvio operacional #4',
            status: 'EM_TRATATIVA',
            planta_id: 8,
          },
        },
      ],
    });
  });

  it('executa uma unica consulta parametrizada com limite 15', async () => {
    await request(app.getHttpServer()).get('/api/escalonamentos').expect(200);

    expect(query).toHaveBeenCalledTimes(1);
    expect(query.mock.calls[0][1]).toEqual([15]);
  });

  it('barra final tambem resolve a rota', async () => {
    await request(app.getHttpServer()).get('/api/escalonamentos/').expect(200);
  });

  it('aplica filtros normalizados nos parametros da consulta', async () => {
    await request(app.getHttpServer())
      .get('/api/escalonamentos?nivelOrigem=n3&nivelDestino=%20N4%20')
      .expect(200);

    expect(query.mock.calls[0][1]).toEqual(['N3', 'N4', 15]);
  });

  it('filtros em branco sao ignorados', async () => {
    await request(app.getHttpServer())
      .get('/api/escalonamentos?nivelOrigem=&nivelDestino=%20')
      .expect(200);

    expect(query.mock.calls[0][1]).toEqual([15]);
  });

  it('lista vazia responde 200 com total zero', async () => {
    query.mockResolvedValue({ rows: [] });

    const res = await request(app.getHttpServer())
      .get('/api/escalonamentos')
      .expect(200);

    expect(res.body).toMatchObject({ total: 0, itens: [] });
  });

  it('item sem encadeamento e sem PIAP traz nulos', async () => {
    query.mockResolvedValue({
      rows: [
        linha({
          campo_escalonado_id: null,
          anterior_id: null,
          anterior_nivel_origem: null,
          anterior_nivel_destino: null,
          piap_encontrado_id: null,
          piap_problema: null,
          piap_status: null,
          piap_planta_id: null,
        }),
      ],
    });

    const res = await request(app.getHttpServer())
      .get('/api/escalonamentos')
      .expect(200);

    expect(res.body.itens[0]).toMatchObject({
      campo_escalonado_id: null,
      escalonamento_anterior: null,
      piap_resumo: null,
    });
  });

  it.each([
    ['nivelOrigem=N9', 'nivelOrigem inválido'],
    ['nivelDestino=X', 'nivelDestino inválido'],
    ['nivelOrigem=N1&nivelDestino=N7', 'nivelDestino inválido'],
    ['nivelOrigem=N9&nivelDestino=N8', 'nivelOrigem inválido'],
    ['nivelOrigem=N1&nivelOrigem=N2', 'nivelOrigem inválido'],
    ["nivelOrigem=N1'%20OR%20'1'='1", 'nivelOrigem inválido'],
  ])('400 para ?%s', async (queryString, erro) => {
    const res = await request(app.getHttpServer())
      .get(`/api/escalonamentos?${queryString}`)
      .expect(400);

    expect(res.body).toEqual({ erro });
    expect(query).not.toHaveBeenCalled();
  });

  it.each(['post', 'put', 'patch', 'delete'] as const)(
    '405 para %s',
    async (metodo) => {
      const res = await request(app.getHttpServer())
        [metodo]('/api/escalonamentos')
        .expect(405);

      expect(res.body).toEqual({
        erro: 'Método não permitido',
        metodo_recebido: metodo.toUpperCase(),
      });
    },
  );

  it('500 amigavel sem vazar o erro do banco', async () => {
    query.mockRejectedValue(
      new Error('relation "escalonamento" does not exist'),
    );

    const res = await request(app.getHttpServer())
      .get('/api/escalonamentos')
      .expect(500);

    expect(res.body.erro).toBe('Erro interno');
    expect(JSON.stringify(res.body)).not.toContain('escalonamento');
  });

  it('banco indisponivel responde mensagem especifica', async () => {
    query.mockRejectedValue(
      Object.assign(new Error('conexao recusada'), { code: 'ECONNREFUSED' }),
    );

    const res = await request(app.getHttpServer())
      .get('/api/escalonamentos')
      .expect(500);

    expect(res.body.erro).toBe('Banco de dados indisponível');
  });
});
