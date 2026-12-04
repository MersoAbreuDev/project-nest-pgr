import { INestApplication, Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { DatabaseService } from '../src/database/database.service';
import { registrarConsulta } from '../src/observabilidade/contexto-requisicao';
import {
  ComentarioDoPiapRow,
  EscalonamentoDoPiapRow,
  PiapRow,
} from '../src/piaps/piaps.types';

function piap(id: string, parcial: Partial<PiapRow> = {}): PiapRow {
  return {
    id,
    planta_id: 5,
    reuniao_id: '2',
    autor_id: 65,
    autor_nome: 'Colaborador Simulado 065',
    autor_cargo: 'Operador de Linha',
    problema: `Desvio operacional #${id}`,
    impacto: 'Impacto estimado',
    acao_imediata: 'Contencao imediata',
    top3: false,
    go_and_see: false,
    suporte_solicitado: true,
    status: 'ABERTO',
    criado_em: '2026-10-22 08:15:00',
    ...parcial,
  };
}

function escalonamento(
  id: string,
  piapId: string,
  parcial: Partial<EscalonamentoDoPiapRow> = {},
): EscalonamentoDoPiapRow {
  return {
    id,
    piap_id: piapId,
    nivel_origem: 'N4',
    nivel_destino: 'N5',
    campo_escalonado_id: null,
    motivo: 'Subida N4->N5',
    criado_em: '2026-10-22 09:00:00',
    ...parcial,
  };
}

function comentario(id: string, piapId: string): ComentarioDoPiapRow {
  return {
    id,
    piap_id: piapId,
    autor: 'Colaborador Simulado 002',
    texto: `Acompanhamento ${id}`,
    criado_em: '2026-12-01 12:30:00',
  };
}

describe('GET /api/piaps (integracao, banco mockado)', () => {
  let app: INestApplication;
  const query = jest.fn();

  function respostasPorConsulta(
    dados: {
      piaps?: PiapRow[];
      escalonamentos?: EscalonamentoDoPiapRow[];
      comentarios?: ComentarioDoPiapRow[];
    } = {},
  ) {
    query.mockImplementation(
      (_texto: string, _parametros: unknown[], nome: string) => {
        const rows = {
          'piaps.listar': dados.piaps ?? [piap('1'), piap('2')],
          'piaps.escalonamentos': dados.escalonamentos ?? [],
          'piaps.comentarios': dados.comentarios ?? [],
        }[nome];
        return Promise.resolve({ rows });
      },
    );
  }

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
    respostasPorConsulta();
  });

  afterAll(async () => {
    await app.close();
    jest.restoreAllMocks();
  });

  it('200 com o contrato do legado e itens completos', async () => {
    respostasPorConsulta({
      piaps: [piap('1', { top3: true }), piap('2')],
      escalonamentos: [
        escalonamento('10', '1'),
        escalonamento('11', '1', { campo_escalonado_id: '10' }),
      ],
      comentarios: [comentario('20', '2')],
    });

    const res = await request(app.getHttpServer())
      .get('/api/piaps')
      .expect(200);

    expect(res.body).toEqual({
      total: 2,
      tempo_ms: expect.any(Number),
      consultas_sql: 3,
      itens: [
        {
          id: 1,
          planta_id: 5,
          reuniao_id: 2,
          criado_por: {
            id: 65,
            nome: 'Colaborador Simulado 065',
            cargo: 'Operador de Linha',
          },
          problema: 'Desvio operacional #1',
          impacto: 'Impacto estimado',
          acao_imediata: 'Contencao imediata',
          top3: true,
          go_and_see: false,
          suporte_solicitado: true,
          status: 'ABERTO',
          criado_em: '2026-10-22 08:15:00',
          escalonamentos: [
            {
              id: 10,
              nivel_origem: 'N4',
              nivel_destino: 'N5',
              campo_escalonado_id: null,
              motivo: 'Subida N4->N5',
              criado_em: '2026-10-22 09:00:00',
            },
            {
              id: 11,
              nivel_origem: 'N4',
              nivel_destino: 'N5',
              campo_escalonado_id: 10,
              motivo: 'Subida N4->N5',
              criado_em: '2026-10-22 09:00:00',
            },
          ],
          comentarios: [],
        },
        {
          id: 2,
          planta_id: 5,
          reuniao_id: 2,
          criado_por: {
            id: 65,
            nome: 'Colaborador Simulado 065',
            cargo: 'Operador de Linha',
          },
          problema: 'Desvio operacional #2',
          impacto: 'Impacto estimado',
          acao_imediata: 'Contencao imediata',
          top3: false,
          go_and_see: false,
          suporte_solicitado: true,
          status: 'ABERTO',
          criado_em: '2026-10-22 08:15:00',
          escalonamentos: [],
          comentarios: [
            {
              id: 20,
              autor: 'Colaborador Simulado 002',
              texto: 'Acompanhamento 20',
              criado_em: '2026-12-01 12:30:00',
            },
          ],
        },
      ],
    });
  });

  it('executa 3 consultas nomeadas, com limites e sem N+1', async () => {
    await request(app.getHttpServer()).get('/api/piaps').expect(200);

    expect(query).toHaveBeenCalledTimes(3);
    expect(query.mock.calls.map((chamada) => chamada[2])).toEqual([
      'piaps.listar',
      'piaps.escalonamentos',
      'piaps.comentarios',
    ]);
    expect(query.mock.calls[0][1]).toEqual([12]);
    expect(query.mock.calls[1][1]).toEqual([['1', '2']]);
    expect(query.mock.calls[2][1]).toEqual([['1', '2'], 5]);
  });

  it('aceita a barra final, como o legado', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/piaps/')
      .expect(200);

    expect(res.body.total).toBe(2);
  });

  it('sem resultados, responde lista vazia com uma unica consulta', async () => {
    respostasPorConsulta({ piaps: [] });

    const res = await request(app.getHttpServer())
      .get('/api/piaps?status=INEXISTENTE')
      .expect(200);

    expect(res.body).toEqual({
      total: 0,
      tempo_ms: expect.any(Number),
      consultas_sql: 1,
      itens: [],
    });
    expect(query).toHaveBeenCalledTimes(1);
  });

  it('autor ausente vira criado_por nulo', async () => {
    respostasPorConsulta({
      piaps: [
        piap('1', { autor_id: null, autor_nome: null, autor_cargo: null }),
      ],
    });

    const res = await request(app.getHttpServer())
      .get('/api/piaps')
      .expect(200);

    expect(res.body.itens[0].criado_por).toBeNull();
  });

  describe('filtros', () => {
    it('normaliza o status e o envia como parametro, nunca no texto SQL', async () => {
      await request(app.getHttpServer())
        .get('/api/piaps?status=%20em_tratativa%20')
        .expect(200);

      expect(query.mock.calls[0][1]).toEqual(['EM_TRATATIVA', 12]);
      expect(query.mock.calls[0][0]).not.toContain('EM_TRATATIVA');
    });

    it.each([
      ['true', 'p.top3 = TRUE'],
      ['1', 'p.top3 = TRUE'],
      ['sim', 'p.top3 = TRUE'],
      ['false', 'p.top3 = FALSE'],
      ['0', 'p.top3 = FALSE'],
      ['nao', 'p.top3 = FALSE'],
    ])('top3=%s aplica %s', async (valor, condicao) => {
      await request(app.getHttpServer())
        .get(`/api/piaps?top3=${valor}`)
        .expect(200);

      expect(query.mock.calls[0][0]).toContain(condicao);
    });

    it.each(['talvez', '', 'true&top3=false'])(
      'top3=%j e ignorado sem erro',
      async (valor) => {
        await request(app.getHttpServer())
          .get(`/api/piaps?top3=${valor}`)
          .expect(200);

        expect(query.mock.calls[0][0]).not.toContain('p.top3 =');
      },
    );

    it('combina status e top3', async () => {
      await request(app.getHttpServer())
        .get('/api/piaps?status=ABERTO&top3=true')
        .expect(200);

      expect(query.mock.calls[0][0]).toContain(
        'WHERE UPPER(p.status) = $1 AND p.top3 = TRUE',
      );
      expect(query.mock.calls[0][1]).toEqual(['ABERTO', 12]);
    });

    it('status em branco e ignorado', async () => {
      await request(app.getHttpServer()).get('/api/piaps?status=').expect(200);

      expect(query.mock.calls[0][0]).not.toContain('WHERE');
    });
  });

  describe('400', () => {
    it.each([
      ['hifen', 'A-B'],
      ['tentativa de injecao', encodeURIComponent("A' OR 1=1--")],
      ['ponto e virgula', encodeURIComponent('A;DROP TABLE piap')],
      ['acento', encodeURIComponent('ANÁLISE')],
      ['parametro repetido', 'ABERTO&status=CONCLUIDO'],
    ])(
      'status invalido (%s) responde 400 sem tocar no banco',
      async (_nome, valor) => {
        const res = await request(app.getHttpServer())
          .get(`/api/piaps?status=${valor}`)
          .expect(400);

        expect(res.body).toEqual({ erro: 'Filtro de status inválido' });
        expect(query).not.toHaveBeenCalled();
      },
    );

    it('status invalido tem prioridade mesmo com top3 valido', async () => {
      await request(app.getHttpServer())
        .get('/api/piaps?status=X-Y&top3=true')
        .expect(400);

      expect(query).not.toHaveBeenCalled();
    });
  });

  describe('405', () => {
    it.each(['post', 'put', 'patch', 'delete'] as const)(
      '%s responde 405 sem tocar no banco',
      async (metodo) => {
        const res = await request(app.getHttpServer())
          [metodo]('/api/piaps')
          .expect(405);

        expect(res.body.erro).toBeDefined();
        expect(query).not.toHaveBeenCalled();
      },
    );
  });

  describe('500', () => {
    it('falha na consulta responde mensagem amigavel sem vazar detalhes', async () => {
      query.mockRejectedValue(
        new Error('relation "piap" does not exist at position 123'),
      );

      const res = await request(app.getHttpServer())
        .get('/api/piaps')
        .expect(500);

      expect(res.body.erro).toBe('Erro interno');
      expect(JSON.stringify(res.body)).not.toContain('piap');
      expect(res.body.detalhe).toBe(
        'Não foi possível processar sua solicitação. Tente novamente em instantes.',
      );
    });

    it('falha em uma das consultas em lote tambem vira 500, sem resposta parcial', async () => {
      query.mockImplementation(
        (_texto: string, _parametros: unknown[], nome: string) => {
          if (nome === 'piaps.comentarios') {
            return Promise.reject(new Error('falhou'));
          }
          return Promise.resolve({
            rows: nome === 'piaps.listar' ? [piap('1')] : [],
          });
        },
      );

      const res = await request(app.getHttpServer())
        .get('/api/piaps')
        .expect(500);

      expect(res.body).not.toHaveProperty('itens');
    });

    it('banco indisponivel responde mensagem especifica', async () => {
      query.mockRejectedValue(
        Object.assign(new Error('conexao recusada'), { code: 'ECONNREFUSED' }),
      );

      const res = await request(app.getHttpServer())
        .get('/api/piaps')
        .expect(500);

      expect(res.body.erro).toBe('Banco de dados indisponível');
    });
  });
});
