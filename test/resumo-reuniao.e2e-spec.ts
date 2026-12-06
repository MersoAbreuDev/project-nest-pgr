import { INestApplication, Logger } from '@nestjs/common';
import request from 'supertest';
import { ResumoRow } from '../src/resumo-reuniao/resumo-reuniao.types';
import { criarAppComBancoFalso } from './support/app-teste';
import {
  descreverFalhasDoBanco,
  descreverMetodoNaoPermitido,
} from './support/erros-padrao';
import {
  comentario,
  escalonamento,
  indicadorRow,
  participante,
  piap,
  pilar,
  plano,
  resumoRow,
} from './support/resumo-reuniao-linhas';

const CAMINHO = '/api/reunioes/5/resumo';

describe('GET /api/reunioes/:id/resumo (integracao, banco mockado)', () => {
  let app: INestApplication;
  const query = jest.fn();

  function respondeCom(resumo: ResumoRow | null) {
    query.mockResolvedValue({ rows: resumo === null ? [] : [resumo] });
  }

  beforeAll(async () => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation();

    app = await criarAppComBancoFalso(query);
  });

  beforeEach(() => {
    query.mockReset();
    respondeCom(resumoRow());
  });

  afterAll(async () => {
    await app.close();
    jest.restoreAllMocks();
  });

  it('200 com o contrato do legado e todas as secoes', async () => {
    const res = await request(app.getHttpServer()).get(CAMINHO).expect(200);

    expect(res.body).toEqual({
      tempo_ms: expect.any(Number),
      consultas_sql: 1,
      reuniao: {
        id: 5,
        planta_id: 8,
        planta: { nome: 'Unidade Industrial Teta', codigo: 'PL-08' },
        nivel: 'N3',
        data_reuniao: '2026-01-05',
        dia_semana: 'SEGUNDA',
        inicio: '2026-01-05 06:00:00',
        fim: '2026-01-05 06:25:00',
        status: 'CONCLUIDA',
        campo_timer_segundos: 900,
        resumo_texto: 'Ritual N3',
      },
      tempo_total_pilares_segundos: 180,
      participantes: [
        {
          pessoa_id: 17,
          nome: 'Maria Souza',
          email: 'maria@empresa.com',
          cargo: 'Supervisora',
          presente: true,
          papel: 'FACILITADOR',
        },
      ],
      pilares: [
        {
          pilar_id: 2,
          descricao: 'Qualidade',
          ordem: 2,
          timer_segundos: 180,
          observacao: 'Sem desvios.',
        },
      ],
      indicadores: [
        {
          id: 953,
          indicador_id: 4,
          nome: 'OEE',
          unidade: '%',
          periodo: '2026-01-05',
          real: 78.9,
          acumulado: 80.1,
          override_valor: null,
          valor_efetivo: 78.9,
          origem: 'TELEMETRIA',
          semaforo: 'VERDE',
        },
      ],
      planos_acao: [
        {
          id: 301,
          dono: { id: 17, nome: 'Maria Souza', cargo: 'Supervisora' },
          descricao: 'Trocar rolamento.',
          prazo: '2026-01-12',
          status: 'EM_ANDAMENTO',
          semaforo: 'AMARELO',
          concluido: false,
          comentarios: [
            { texto: 'Aguardando peça.', criado_em: '2026-01-06 09:30:00' },
          ],
        },
      ],
      piaps: [
        {
          id: 88,
          criado_por_id: 17,
          problema: 'Falha na seladora.',
          impacto: 'Perda de 2 h.',
          acao_imediata: 'Parada preventiva.',
          top3: true,
          go_and_see: false,
          suporte_solicitado: false,
          status: 'ABERTO',
          criado_em: '2026-01-05 07:10:00',
          escalonamentos: [
            {
              id: 41,
              nivel_origem: 'N1',
              nivel_destino: 'N2',
              campo_escalonado_id: null,
              motivo: 'Sem solução na linha.',
            },
          ],
        },
      ],
      comentarios: [
        {
          id: 12,
          autor: 'Maria Souza',
          texto: 'Reunião objetiva.',
          criado_em: '2026-01-05 08:00:00',
        },
      ],
    });
  });

  it('executa uma unica consulta nomeada, com o id como parametro', async () => {
    await request(app.getHttpServer()).get(CAMINHO).expect(200);

    expect(query).toHaveBeenCalledTimes(1);
    expect(query.mock.calls[0][1]).toEqual(['5']);
    expect(query.mock.calls[0][2]).toBe('resumo.reuniao');
  });

  it('reuniao sem planta devolve planta nula', async () => {
    respondeCom(resumoRow({ planta_id: 0, planta: null }));

    const res = await request(app.getHttpServer()).get(CAMINHO).expect(200);

    expect(res.body.reuniao.planta).toBeNull();
    expect(res.body.reuniao.planta_id).toBe(0);
  });

  it('indicador com override numerico usa o override no valor efetivo e no semaforo', async () => {
    respondeCom(
      resumoRow({ indicadores: [indicadorRow({ override_valor: '60' })] }),
    );

    const res = await request(app.getHttpServer()).get(CAMINHO).expect(200);

    expect(res.body.indicadores[0]).toMatchObject({
      override_valor: 60,
      valor_efetivo: 60,
      semaforo: 'VERMELHO',
    });
  });

  it('devolve varios itens aninhados na ordem recebida e soma o tempo dos pilares', async () => {
    respondeCom(
      resumoRow({
        participantes: [participante(), participante({ pessoa_id: 18 })],
        pilares: [pilar(), pilar({ pilar_id: 3 })],
        planos_acao: [plano(), plano({ id: 302, dono: null })],
        piaps: [
          piap(),
          piap({
            id: 89,
            escalonamentos: [
              escalonamento({ id: 42 }),
              escalonamento({ id: 43 }),
            ],
          }),
        ],
        comentarios: [comentario(), comentario({ id: 13 })],
      }),
    );

    const res = await request(app.getHttpServer()).get(CAMINHO).expect(200);

    expect(res.body.tempo_total_pilares_segundos).toBe(360);
    expect(res.body.participantes).toHaveLength(2);
    expect(res.body.planos_acao.map((p: { id: number }) => p.id)).toEqual([
      301, 302,
    ]);
    expect(res.body.planos_acao[1].dono).toBeNull();
    expect(
      res.body.piaps.map(
        (p: { escalonamentos: unknown[] }) => p.escalonamentos.length,
      ),
    ).toEqual([1, 2]);
    expect(res.body.comentarios.map((c: { id: number }) => c.id)).toEqual([
      12, 13,
    ]);
  });

  describe('compatibilidade de caminho com o legado', () => {
    it.each([
      '/api/reunioes/5/resumo/',
      '/api/reunioes/005/resumo',
      '/api/reunioes/%35/resumo',
      '/api/reunioes/5/res%75mo',
      '/api/reunioes/5/x/resumo',
      '/api/reunioes//5/resumo',
    ])('%s responde 200 para a reuniao 5', async (caminho) => {
      const res = await request(app.getHttpServer()).get(caminho).expect(200);

      expect(res.body.reuniao.id).toBe(5);
      expect(query.mock.calls[0][1]).toEqual(['5']);
    });

    it.each([
      '/api/reunioes/resumo',
      '/api/reunioes//resumo',
      '/api/reunioes/abc/resumo',
      '/api/reunioes/-5/resumo',
      '/api/reunioes/%205/resumo',
      '/api/reunioes/5%2e/resumo',
    ])('%s responde 400 sem consultar o banco', async (caminho) => {
      const res = await request(app.getHttpServer()).get(caminho).expect(400);

      expect(res.body).toEqual({ erro: 'ID de reunião inválido' });
      expect(query).not.toHaveBeenCalled();
    });

    it.each([
      '/api/reunioes/5',
      '/api/reunioes/5/',
      '/api/reunioes/5/Resumo',
      '/api/reunioes/5/resumo//',
      '/api/reunioes/5%2Fresumo',
      '/API/REUNIOES/5/resumo',
    ])('%s responde 404 de rota inexistente', async (caminho) => {
      const res = await request(app.getHttpServer()).get(caminho).expect(404);

      expect(res.body).toEqual({ erro: 'Rota não encontrada', caminho });
      expect(query).not.toHaveBeenCalled();
    });

    it('escape de porcentagem malformado responde 400 do dominio, como o legado', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/reunioes/%ZZ/resumo')
        .expect(400);

      expect(res.body).toEqual({ erro: 'ID de reunião inválido' });
      expect(query).not.toHaveBeenCalled();
    });
  });

  describe('404', () => {
    it('reuniao inexistente responde 404', async () => {
      respondeCom(null);

      const res = await request(app.getHttpServer())
        .get('/api/reunioes/999999/resumo')
        .expect(404);

      expect(res.body).toEqual({ erro: 'Reunião não encontrada' });
      expect(query).toHaveBeenCalledTimes(1);
    });

    it.each([
      '/api/reunioes/9223372036854775808/resumo',
      '/api/reunioes/99999999999999999999999/resumo',
    ])('%s responde 404 sem consultar o banco', async (caminho) => {
      const res = await request(app.getHttpServer()).get(caminho).expect(404);

      expect(res.body).toEqual({ erro: 'Reunião não encontrada' });
      expect(query).not.toHaveBeenCalled();
    });
  });

  descreverMetodoNaoPermitido(() => app, query, CAMINHO);
  descreverFalhasDoBanco(() => app, query, CAMINHO, 'reuniao');
});
