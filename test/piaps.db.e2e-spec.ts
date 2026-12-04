import request from 'supertest';
import { PiapsRepository } from '../src/piaps/piaps.repository';
import legado from './fixtures/piaps-legado.json';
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

suiteComBancoReal('GET /api/piaps (integracao, Postgres real)', () => {
  const app = usarBancoReal();

  descreverParidadeComLegado(app, casos);

  describe('desempenho', () => {
    it('executa 3 consultas, contra 44 a 49 do legado', async () => {
      const res = await request(app().getHttpServer())
        .get('/api/piaps')
        .expect(200);

      expect(res.body.total).toBe(12);
      expect(res.body.consultas_sql).toBe(3);
    });

    it('filtro sem resultado executa uma unica consulta', async () => {
      const res = await request(app().getHttpServer())
        .get('/api/piaps?status=INEXISTENTE')
        .expect(200);

      expect(res.body).toMatchObject({ total: 0, consultas_sql: 1 });
    });
  });

  describe('ordem dos comentarios', () => {
    it('comentarios com a mesma data saem por id crescente, como o legado', async () => {
      const repository = app().get(PiapsRepository);

      const linhas = await repository.listarComentarios(['61'], 5);
      const empatados = linhas.filter(
        (linha) => linha.criado_em === '2026-12-26 12:30:00',
      );

      expect(empatados.map((linha) => linha.id)).toEqual(['3827', '10600']);
    });

    it('limita a 5 comentarios por PIAP, mesmo pedindo varios PIAPs', async () => {
      const repository = app().get(PiapsRepository);
      const ids = Array.from({ length: 30 }, (_, i) => String(i + 1));

      const linhas = await repository.listarComentarios(ids, 5);
      const porPiap = new Map<string, number>();
      for (const linha of linhas) {
        porPiap.set(linha.piap_id, (porPiap.get(linha.piap_id) ?? 0) + 1);
      }

      expect(Math.max(...porPiap.values())).toBeLessThanOrEqual(5);
    });

    it('nunca devolve mais de uma linha por comentario e traz o nome do autor', async () => {
      const repository = app().get(PiapsRepository);

      const linhas = await repository.listarComentarios(
        ['1', '2', '3', '5'],
        5,
      );
      const ids = linhas.map((linha) => linha.id);

      expect(new Set(ids).size).toBe(ids.length);
      expect(linhas.every((linha) => linha.autor.length > 0)).toBe(true);
    });
  });

  descreverIndicesDeApoio(
    app,
    ['piap', 'comentario', 'escalonamento'],
    [
      'idx_escalonamento_piap_id',
      'idx_comentario_entidade_recentes',
      'idx_piap_status_maiusculo_id',
    ],
    [
      {
        descricao: 'escalonamentos por PIAP',
        sql: `SELECT id FROM escalonamento WHERE piap_id = ANY('{1,2,3,4,5,6,7,8,9,10,11,12}'::bigint[]) ORDER BY piap_id, id`,
        indice: 'idx_escalonamento_piap_id',
      },
      {
        descricao: 'comentarios de um PIAP',
        sql: `SELECT id FROM comentario WHERE entidade_tipo = 'PIAP' AND entidade_id = 1 ORDER BY criado_em DESC, id ASC LIMIT 5`,
        indice: 'idx_comentario_entidade_recentes',
      },
    ],
  );
});
