import { INestApplication, Logger } from '@nestjs/common';
import request from 'supertest';
import { SnapshotMedicaoRow } from '../src/dashboard/dashboard.types';
import { criarAppComBancoFalso } from './support/app-teste';
import {
  descreverFalhasDoBanco,
  descreverMetodoNaoPermitido,
} from './support/erros-padrao';

const PLANTA = { id: 2, nome: 'Unidade Industrial Beta', codigo: 'PL-02' };

function linha(
  snapshotId: string,
  parcial: Partial<SnapshotMedicaoRow> = {},
): SnapshotMedicaoRow {
  return {
    snapshot_id: snapshotId,
    planta_id: 2,
    periodo: '2026-12-31',
    delay: 11.59,
    speed_loss: 14.73,
    waste: 3.49,
    oee: 59.79,
    kpi_json: { tendencia: 'QUEDA' },
    recalculado: false,
    medicao_id: `${snapshotId}00`,
    indicador_id: 3,
    indicador_encontrado_id: 3,
    indicador_nome: 'Waste',
    indicador_unidade: '%',
    indicador_meta: 5,
    limite_verde: 2.5,
    limite_amarelo: 5,
    real: 4,
    acumulado: 4.2,
    override_valor: null,
    origem: 'TELEMETRIA',
    meta_id: '1',
    meta_valor: '5',
    meta_tipo_periodo: 'MES',
    ...parcial,
  };
}

describe('GET /api/dashboard/:plantaId (integracao, banco mockado)', () => {
  let app: INestApplication;
  const query = jest.fn();

  function respostasPorConsulta(
    planta: typeof PLANTA | null = PLANTA,
    linhas: SnapshotMedicaoRow[] = [linha('2'), linha('1')],
  ) {
    query.mockImplementation(
      (_texto: string, _parametros: unknown[], nome: string) =>
        Promise.resolve({
          rows: nome === 'dashboard.planta' ? [planta].filter(Boolean) : linhas,
        }),
    );
  }

  beforeAll(async () => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation();

    app = await criarAppComBancoFalso(query);
  });

  beforeEach(() => {
    query.mockReset();
    respostasPorConsulta();
  });

  afterAll(async () => {
    await app.close();
    jest.restoreAllMocks();
  });

  it('200 com o contrato do legado e os kpis de cada snapshot', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/dashboard/2')
      .expect(200);

    expect(res.body).toEqual({
      planta: PLANTA,
      tempo_ms: expect.any(Number),
      consultas_sql: 2,
      snapshots: [
        {
          id: 2,
          planta_id: 2,
          periodo: '2026-12-31',
          delay: 11.59,
          speed_loss: 14.73,
          waste: 3.49,
          oee: 59.79,
          tendencia: 'QUEDA',
          recalculado: false,
          kpis: [
            {
              medicao_id: 200,
              indicador_id: 3,
              nome: 'Waste',
              unidade: '%',
              real: 4,
              acumulado: 4.2,
              override_valor: null,
              valor_efetivo: 4,
              meta: 5,
              tipo_periodo: 'MES',
              origem: 'TELEMETRIA',
              semaforo: 'AMARELO',
            },
          ],
        },
        expect.objectContaining({ id: 1 }),
      ],
    });
  });

  it('executa duas consultas nomeadas, com planta e limite como parametros', async () => {
    await request(app.getHttpServer()).get('/api/dashboard/2').expect(200);

    expect(query).toHaveBeenCalledTimes(2);
    expect(query.mock.calls.map((chamada) => chamada[2])).toEqual([
      'dashboard.planta',
      'dashboard.snapshots',
    ]);
    expect(query.mock.calls[0][1]).toEqual([2]);
    expect(query.mock.calls[1][1]).toEqual([2, 10]);
  });

  it('snapshot sem medicoes devolve kpis vazio', async () => {
    respostasPorConsulta(PLANTA, [linha('1', { medicao_id: null })]);

    const res = await request(app.getHttpServer())
      .get('/api/dashboard/2')
      .expect(200);

    expect(res.body.snapshots[0].kpis).toEqual([]);
  });

  it('planta sem snapshots devolve lista vazia', async () => {
    respostasPorConsulta(PLANTA, []);

    const res = await request(app.getHttpServer())
      .get('/api/dashboard/2')
      .expect(200);

    expect(res.body).toMatchObject({ planta: PLANTA, snapshots: [] });
  });

  it('aceita barra final, id com zeros e segmento extra, como o legado', async () => {
    for (const caminho of [
      '/api/dashboard/2/',
      '/api/dashboard/002',
      '/api/dashboard/2/extra',
      '/api/dashboard/%32',
    ]) {
      await request(app.getHttpServer()).get(caminho).expect(200);
    }
  });

  describe('janela de dias', () => {
    it.each([
      ['1', 1],
      ['30', 30],
      ['%204%20', 4],
      ['0', 10],
      ['31', 10],
      ['abc', 10],
      ['', 10],
      ['3&dias=4', 10],
    ])('dias=%s usa %d snapshots', async (valor, esperado) => {
      await request(app.getHttpServer())
        .get(`/api/dashboard/2?dias=${valor}`)
        .expect(200);

      expect(query.mock.calls[1][1]).toEqual([2, esperado]);
    });
  });

  describe('400', () => {
    it.each(['abc', '-1', '1.5', '%20', '1;DROP', '1%2F2'])(
      'id %s responde 400 sem tocar no banco',
      async (id) => {
        const res = await request(app.getHttpServer())
          .get(`/api/dashboard/${id}`)
          .expect(400);

        expect(res.body).toEqual({ erro: 'ID de planta inválido' });
        expect(query).not.toHaveBeenCalled();
      },
    );

    it('barra final sem id responde 400, como o legado', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/dashboard/')
        .expect(400);

      expect(res.body).toEqual({ erro: 'ID de planta inválido' });
    });
  });

  describe('404', () => {
    it('planta inexistente responde 404 sem buscar snapshots', async () => {
      respostasPorConsulta(null);

      const res = await request(app.getHttpServer())
        .get('/api/dashboard/13')
        .expect(404);

      expect(res.body).toEqual({ erro: 'Planta não encontrada' });
      expect(query).toHaveBeenCalledTimes(1);
    });

    it('id acima do maior possivel responde 404 sem tocar no banco', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/dashboard/99999999999')
        .expect(404);

      expect(res.body).toEqual({ erro: 'Planta não encontrada' });
      expect(query).not.toHaveBeenCalled();
    });

    it('sem id e sem barra final cai na rota nao encontrada', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/dashboard')
        .expect(404);

      expect(res.body).toEqual({
        erro: 'Rota não encontrada',
        caminho: '/api/dashboard',
      });
    });
  });

  descreverMetodoNaoPermitido(() => app, query, '/api/dashboard/2');

  descreverFalhasDoBanco(() => app, query, '/api/dashboard/2', 'planta');

  describe('500', () => {
    it('falha na busca de snapshots tambem vira 500, sem resposta parcial', async () => {
      query.mockImplementation(
        (_texto: string, _parametros: unknown[], nome: string) =>
          nome === 'dashboard.snapshots'
            ? Promise.reject(new Error('falhou'))
            : Promise.resolve({ rows: [PLANTA] }),
      );

      const res = await request(app.getHttpServer())
        .get('/api/dashboard/2')
        .expect(500);

      expect(res.body).not.toHaveProperty('snapshots');
    });
  });
});
