import request from 'supertest';
import legado from './fixtures/reunioes-legado.json';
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

suiteComBancoReal('GET /api/reunioes (integracao, Postgres real)', () => {
  const app = usarBancoReal();

  descreverParidadeComLegado(app, casos);

  describe('desempenho', () => {
    it('executa 1 consulta, contra 61 do legado', async () => {
      const res = await request(app().getHttpServer())
        .get('/api/reunioes')
        .expect(200);

      expect(res.body.total).toBe(12);
      expect(res.body.consultas_sql).toBe(1);
    });

    it('com todos os filtros continua em 1 consulta', async () => {
      const res = await request(app().getHttpServer())
        .get('/api/reunioes?plantaId=8&nivel=N1&turno=B')
        .expect(200);

      expect(res.body.consultas_sql).toBe(1);
    });
  });

  descreverIndicesDeApoio(
    app,
    ['reuniao', 'piap', 'plano_acao'],
    [
      'idx_reuniao_planta_nivel_id',
      'idx_piap_reuniao_id',
      'idx_plano_acao_reuniao_id',
    ],
    [
      {
        descricao: 'PIAPs de uma reuniao',
        sql: 'SELECT count(*) FROM piap WHERE reuniao_id = 1',
        indice: 'idx_piap_reuniao_id',
      },
      {
        descricao: 'planos de acao de uma reuniao',
        sql: 'SELECT concluido, status FROM plano_acao WHERE reuniao_id = 1',
        indice: 'idx_plano_acao_reuniao_id',
      },
      {
        descricao: 'planta inexistente',
        sql: 'SELECT id FROM reuniao WHERE planta_id = 9999 ORDER BY id LIMIT 12',
        indice: 'idx_reuniao_planta_nivel_id',
      },
    ],
  );
});
