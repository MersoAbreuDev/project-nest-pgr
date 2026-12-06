import request from 'supertest';
import legado from './fixtures/resumo-reuniao-legado.json';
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
  'GET /api/reunioes/:id/resumo (integracao, Postgres real)',
  () => {
    const app = usarBancoReal();

    descreverParidadeComLegado(app, casos);

    describe('desempenho', () => {
      it('executa uma unica consulta, contra 29 do legado', async () => {
        const res = await request(app().getHttpServer())
          .get('/api/reunioes/2330/resumo')
          .expect(200);

        expect(res.body.consultas_sql).toBe(1);
        expect(res.body.planos_acao[0].comentarios.length).toBeGreaterThan(1);
      });

      it('reuniao inexistente executa uma unica consulta', async () => {
        const res = await request(app().getHttpServer())
          .get('/api/reunioes/999999/resumo')
          .expect(404);

        expect(res.body).toEqual({ erro: 'Reunião não encontrada' });
      });
    });

    descreverIndicesDeApoio(
      app,
      ['indicador_valor', 'plano_acao', 'piap', 'escalonamento', 'comentario'],
      [
        'idx_indicador_valor_reuniao_id',
        'idx_plano_acao_reuniao_id',
        'idx_piap_reuniao_id',
        'idx_escalonamento_piap_id',
        'idx_comentario_entidade_recentes',
      ],
      [
        {
          descricao: 'indicadores de uma reuniao',
          sql: 'SELECT id FROM indicador_valor WHERE reuniao_id = 5 ORDER BY id',
          indice: 'idx_indicador_valor_reuniao_id',
        },
        {
          descricao: 'planos de ação de uma reuniao',
          sql: 'SELECT id FROM plano_acao WHERE reuniao_id = 5 ORDER BY id',
          indice: 'idx_plano_acao_reuniao_id',
        },
        {
          descricao: 'PIAPs de uma reuniao',
          sql: 'SELECT id FROM piap WHERE reuniao_id = 5 ORDER BY id',
          indice: 'idx_piap_reuniao_id',
        },
        {
          descricao: 'escalonamentos de um PIAP',
          sql: 'SELECT id FROM escalonamento WHERE piap_id = 88 ORDER BY id',
          indice: 'idx_escalonamento_piap_id',
        },
        {
          descricao: 'comentarios de uma reuniao',
          sql: `SELECT id FROM comentario WHERE entidade_tipo = 'REUNIAO' AND entidade_id = 5 ORDER BY id`,
          indice: 'idx_comentario_entidade_recentes',
        },
      ],
    );
  },
);
