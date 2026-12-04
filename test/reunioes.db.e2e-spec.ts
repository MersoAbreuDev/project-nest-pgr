import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import legado from './fixtures/reunioes-legado.json';
import {
  criarAppComBancoReal,
  nomesDeIndices,
  planoDeExecucao,
} from './support/app-teste';
import {
  CasosLegado,
  descreverParidadeComLegado,
  executarComBancoReal,
} from './support/paridade-legado';

const suite = executarComBancoReal ? describe : describe.skip;
const casos = legado as CasosLegado;

suite('GET /api/reunioes (integracao, Postgres real)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await criarAppComBancoReal();
  });

  afterAll(async () => {
    await app.close();
  });

  descreverParidadeComLegado(() => app, casos);

  describe('desempenho', () => {
    it('executa 1 consulta, contra 61 do legado', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/reunioes')
        .expect(200);

      expect(res.body.total).toBe(12);
      expect(res.body.consultas_sql).toBe(1);
    });

    it('com todos os filtros continua em 1 consulta', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/reunioes?plantaId=8&nivel=N1&turno=B')
        .expect(200);

      expect(res.body.consultas_sql).toBe(1);
    });
  });

  describe('indices de apoio', () => {
    it('existem no banco', async () => {
      const nomes = await nomesDeIndices(app, [
        'reuniao',
        'piap',
        'plano_acao',
      ]);

      expect(nomes).toEqual(
        expect.arrayContaining([
          'idx_reuniao_planta_nivel_id',
          'idx_piap_reuniao_id',
          'idx_plano_acao_reuniao_id',
        ]),
      );
    });

    it('PIAPs de uma reuniao usam o indice, e nao varrem a tabela', async () => {
      const texto = await planoDeExecucao(
        app,
        'SELECT count(*) FROM piap WHERE reuniao_id = 1',
      );

      expect(texto).toContain('idx_piap_reuniao_id');
      expect(texto).not.toContain('Seq Scan');
    });

    it('planos de acao de uma reuniao usam o indice, e nao varrem a tabela', async () => {
      const texto = await planoDeExecucao(
        app,
        'SELECT concluido, status FROM plano_acao WHERE reuniao_id = 1',
      );

      expect(texto).toContain('idx_plano_acao_reuniao_id');
      expect(texto).not.toContain('Seq Scan');
    });

    it('planta inexistente usa o indice, e nao varre a tabela', async () => {
      const texto = await planoDeExecucao(
        app,
        'SELECT id FROM reuniao WHERE planta_id = 9999 ORDER BY id LIMIT 12',
      );

      expect(texto).toContain('idx_reuniao_planta_nivel_id');
      expect(texto).not.toContain('Seq Scan');
    });
  });
});
