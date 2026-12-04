import { INestApplication, Logger } from '@nestjs/common';
import request from 'supertest';
import { ReuniaoRow } from '../src/reunioes/reunioes.types';
import { criarAppComBancoFalso } from './support/app-teste';

function reuniao(id: string, parcial: Partial<ReuniaoRow> = {}): ReuniaoRow {
  return {
    id,
    planta_id: 2,
    planta_nome: 'Unidade Industrial Beta (PL-02)',
    nivel: 'N4',
    data_reuniao: '2026-02-13',
    dia_semana: 'sexta-feira',
    inicio: '2026-02-13 15:00:00',
    fim: '2026-02-13 15:45:00',
    status: 'CONCLUIDA',
    campo_timer_segundos: 953,
    resumo_texto: 'Resumo da reuniao',
    total_participantes: 4,
    total_presentes: 3,
    total_piaps: 1,
    total_planos_abertos: 2,
    ...parcial,
  };
}

describe('GET /api/reunioes (integracao, banco mockado)', () => {
  let app: INestApplication;
  const query = jest.fn();

  beforeAll(async () => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation();

    app = await criarAppComBancoFalso(query);
  });

  beforeEach(() => {
    query.mockReset();
    query.mockResolvedValue({ rows: [reuniao('1'), reuniao('2')] });
  });

  afterAll(async () => {
    await app.close();
    jest.restoreAllMocks();
  });

  it('200 com o contrato do legado e itens completos', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/reunioes')
      .expect(200);

    expect(res.body).toEqual({
      total: 2,
      tempo_ms: expect.any(Number),
      consultas_sql: 1,
      itens: [
        {
          id: 1,
          planta_id: 2,
          planta_nome: 'Unidade Industrial Beta (PL-02)',
          nivel: 'N4',
          data_reuniao: '2026-02-13',
          dia_semana: 'sexta-feira',
          inicio: '2026-02-13 15:00:00',
          fim: '2026-02-13 15:45:00',
          status: 'CONCLUIDA',
          campo_timer_segundos: 953,
          resumo_texto: 'Resumo da reuniao',
          total_participantes: 4,
          total_presentes: 3,
          total_piaps: 1,
          total_planos_abertos: 2,
        },
        expect.objectContaining({ id: 2 }),
      ],
    });
  });

  it('executa uma unica consulta nomeada, com o limite de 12', async () => {
    await request(app.getHttpServer()).get('/api/reunioes').expect(200);

    expect(query).toHaveBeenCalledTimes(1);
    expect(query.mock.calls[0][1]).toEqual([12]);
    expect(query.mock.calls[0][2]).toBe('reunioes.listar');
  });

  it('aceita a barra final, como o legado', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/reunioes/')
      .expect(200);

    expect(res.body.total).toBe(2);
  });

  it('sem resultados, responde lista vazia', async () => {
    query.mockResolvedValue({ rows: [] });

    const res = await request(app.getHttpServer())
      .get('/api/reunioes?plantaId=9999')
      .expect(200);

    expect(res.body).toEqual({
      total: 0,
      tempo_ms: expect.any(Number),
      consultas_sql: 1,
      itens: [],
    });
  });

  describe('filtros', () => {
    it('envia plantaId e nivel normalizados como parametros, nunca no texto SQL', async () => {
      await request(app.getHttpServer())
        .get('/api/reunioes?plantaId=%20007%20&nivel=%20n3%20')
        .expect(200);

      expect(query.mock.calls[0][1]).toEqual([7, 'N3', 12]);
      expect(query.mock.calls[0][0]).not.toContain("'N3'");
    });

    it.each([
      ['A', 'EXTRACT(HOUR FROM inicio) >= 6'],
      ['manha', 'EXTRACT(HOUR FROM inicio) >= 6'],
      ['B', 'EXTRACT(HOUR FROM inicio) >= 14'],
      ['tarde', 'EXTRACT(HOUR FROM inicio) >= 14'],
      ['C', 'EXTRACT(HOUR FROM inicio) >= 22 OR'],
      ['noite', 'EXTRACT(HOUR FROM inicio) >= 22 OR'],
    ])('turno=%s aplica a faixa de horas', async (valor, trecho) => {
      await request(app.getHttpServer())
        .get(`/api/reunioes?turno=${valor}`)
        .expect(200);

      expect(query.mock.calls[0][0]).toContain(trecho);
    });

    it.each(['zzz', '', 'A&turno=B'])(
      'turno=%j e ignorado sem erro',
      async (valor) => {
        await request(app.getHttpServer())
          .get(`/api/reunioes?turno=${valor}`)
          .expect(200);

        expect(query.mock.calls[0][0]).not.toContain(
          'EXTRACT(HOUR FROM inicio) >=',
        );
        expect(query.mock.calls[0][1]).toEqual([12]);
      },
    );

    it('combina os tres filtros', async () => {
      await request(app.getHttpServer())
        .get('/api/reunioes?plantaId=8&nivel=N1&turno=B')
        .expect(200);

      expect(query.mock.calls[0][1]).toEqual([8, 'N1', 12]);
    });

    it('plantaId acima do maior id responde lista vazia sem tocar no banco', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/reunioes?plantaId=99999999999')
        .expect(200);

      expect(res.body).toMatchObject({
        total: 0,
        consultas_sql: 0,
        itens: [],
      });
      expect(query).not.toHaveBeenCalled();
    });

    it('filtros em branco sao ignorados', async () => {
      await request(app.getHttpServer())
        .get('/api/reunioes?plantaId=&nivel=%20&turno=')
        .expect(200);

      expect(query.mock.calls[0][1]).toEqual([12]);
    });
  });

  describe('400', () => {
    it.each([
      ['texto', 'abc', 'abc'],
      ['negativo', '-1', '-1'],
      ['decimal', '1.5', '1.5'],
      ['injecao', encodeURIComponent('1 OR 1=1'), '1 OR 1=1'],
      ['repetido', '1&plantaId=2', '1,2'],
    ])(
      'plantaId invalido (%s) responde 400 sem tocar no banco',
      async (_nome, valor, recebido) => {
        const res = await request(app.getHttpServer())
          .get(`/api/reunioes?plantaId=${valor}`)
          .expect(400);

        expect(res.body).toEqual({
          erro: 'plantaId inválido',
          valor_recebido: recebido,
        });
        expect(query).not.toHaveBeenCalled();
      },
    );

    it.each(['N9', 'x', 'N1&nivel=N2', encodeURIComponent("N1' OR '1'='1")])(
      'nivel invalido (%s) responde 400 sem tocar no banco',
      async (valor) => {
        const res = await request(app.getHttpServer())
          .get(`/api/reunioes?nivel=${valor}`)
          .expect(400);

        expect(res.body).toEqual({
          erro: 'nivel inválido',
          valores_aceitos: ['N1', 'N2', 'N3', 'N4', 'N5'],
        });
        expect(query).not.toHaveBeenCalled();
      },
    );

    it('plantaId invalido tem prioridade sobre nivel invalido', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/reunioes?plantaId=x&nivel=y')
        .expect(400);

      expect(res.body.erro).toBe('plantaId inválido');
    });
  });

  describe('405', () => {
    it.each(['post', 'put', 'patch', 'delete'] as const)(
      '%s responde 405 sem tocar no banco',
      async (metodo) => {
        const res = await request(app.getHttpServer())
          [metodo]('/api/reunioes')
          .expect(405);

        expect(res.body.erro).toBeDefined();
        expect(query).not.toHaveBeenCalled();
      },
    );
  });

  describe('500', () => {
    it('falha na consulta responde mensagem amigavel sem vazar detalhes', async () => {
      query.mockRejectedValue(
        new Error('relation "reuniao" does not exist at position 123'),
      );

      const res = await request(app.getHttpServer())
        .get('/api/reunioes')
        .expect(500);

      expect(res.body.erro).toBe('Erro interno');
      expect(JSON.stringify(res.body)).not.toContain('reuniao');
      expect(res.body.detalhe).toBe(
        'Não foi possível processar sua solicitação. Tente novamente em instantes.',
      );
    });

    it('banco indisponivel responde mensagem especifica', async () => {
      query.mockRejectedValue(
        Object.assign(new Error('conexao recusada'), { code: 'ECONNREFUSED' }),
      );

      const res = await request(app.getHttpServer())
        .get('/api/reunioes')
        .expect(500);

      expect(res.body.erro).toBe('Banco de dados indisponível');
    });
  });
});
