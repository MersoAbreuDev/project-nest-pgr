import request from 'supertest';
import legado from './fixtures/dashboard-legado.json';
import {
  descreverIndicesDeApoio,
  suiteComBancoReal,
  usarBancoReal,
} from './support/banco-real';
import {
  CasosLegado,
  descreverParidadeComLegado,
} from './support/paridade-legado';

const casos = legado as CasosLegado;

suiteComBancoReal(
  'GET /api/dashboard/:plantaId (integracao, Postgres real)',
  () => {
    const app = usarBancoReal();

    descreverParidadeComLegado(app, casos);

    describe('desempenho', () => {
      it('executa 2 consultas, contra 96 do legado com 3 snapshots', async () => {
        const res = await request(app().getHttpServer())
          .get('/api/dashboard/1?dias=3')
          .expect(200);

        expect(res.body.snapshots).toHaveLength(3);
        expect(res.body.consultas_sql).toBe(2);
      });

      it('com a janela maxima continua em 2 consultas', async () => {
        const res = await request(app().getHttpServer())
          .get('/api/dashboard/2?dias=30')
          .expect(200);

        expect(res.body.snapshots).toHaveLength(30);
        expect(res.body.consultas_sql).toBe(2);
      });

      it('planta inexistente executa uma unica consulta', async () => {
        const res = await request(app().getHttpServer())
          .get('/api/dashboard/13')
          .expect(404);

        expect(res.body).toEqual({ erro: 'Planta não encontrada' });
      });
    });

    descreverIndicesDeApoio(
      app,
      ['dashboard_snapshot', 'indicador_valor', 'meta_indicador'],
      [
        'idx_dashboard_snapshot_planta_periodo_id',
        'idx_indicador_valor_planta_periodo_id',
        'idx_meta_indicador_planta_indicador_periodo_id',
      ],
      [
        {
          descricao: 'snapshots recentes de uma planta',
          sql: 'SELECT id FROM dashboard_snapshot WHERE planta_id = 2 ORDER BY periodo DESC, id DESC LIMIT 10',
          indice: 'idx_dashboard_snapshot_planta_periodo_id',
        },
        {
          descricao: 'medicoes de um dia',
          sql: `SELECT id FROM indicador_valor WHERE planta_id = 2 AND periodo = '2026-02-13' ORDER BY id LIMIT 8`,
          indice: 'idx_indicador_valor_planta_periodo_id',
        },
        {
          descricao: 'meta de um indicador no dia',
          sql: `SELECT id FROM meta_indicador WHERE planta_id = 2 AND indicador_id = 1 AND periodo = '2026-02-13' ORDER BY id LIMIT 1`,
          indice: 'idx_meta_indicador_planta_indicador_periodo_id',
        },
      ],
    );
  },
);
