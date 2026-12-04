import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { DatabaseService } from '../src/database/database.service';
import { PiapsRepository } from '../src/piaps/piaps.repository';
import legado from './fixtures/piaps-legado.json';

interface CasoLegado {
  caminho: string;
  status: number;
  corpo?: Record<string, unknown>;
  igual_a?: string;
}

const executar = process.env.PGR_DB_INTEGRATION === '1';
const suite = executar ? describe : describe.skip;
const casos = legado as Record<string, CasoLegado>;

function semCamposVolateis(corpo: Record<string, unknown>) {
  const { tempo_ms: _tempo, consultas_sql: _consultas, ...resto } = corpo;
  return resto;
}

function esperadoDe(caso: CasoLegado): Record<string, unknown> {
  const origem = caso.igual_a ? casos[caso.igual_a] : caso;
  return origem.corpo as Record<string, unknown>;
}

async function plano(app: INestApplication, sql: string): Promise<string> {
  const resultado = await app
    .get(DatabaseService)
    .query<{ 'QUERY PLAN': string }>(`EXPLAIN ${sql}`);
  return resultado.rows.map((linha) => linha['QUERY PLAN']).join('\n');
}

suite('GET /api/piaps (integracao, Postgres real)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('paridade com o legado', () => {
    it.each(Object.entries(casos))(
      'caso %s devolve o mesmo que o legado',
      async (_nome, caso) => {
        const res = await request(app.getHttpServer()).get(caso.caminho);

        expect(res.status).toBe(caso.status);
        if (caso.status === 200) {
          expect(semCamposVolateis(res.body)).toEqual(esperadoDe(caso));
        } else {
          expect(res.body).toEqual(caso.corpo);
        }
      },
    );
  });

  describe('desempenho', () => {
    it('executa 3 consultas, contra 44 a 49 do legado', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/piaps')
        .expect(200);

      expect(res.body.total).toBe(12);
      expect(res.body.consultas_sql).toBe(3);
    });

    it('filtro sem resultado executa uma unica consulta', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/piaps?status=INEXISTENTE')
        .expect(200);

      expect(res.body).toMatchObject({ total: 0, consultas_sql: 1 });
    });
  });

  describe('ordem dos comentarios', () => {
    it('comentarios com a mesma data saem por id crescente, como o legado', async () => {
      const repository = app.get(PiapsRepository);

      const linhas = await repository.listarComentarios(['61'], 5);
      const empatados = linhas.filter(
        (linha) => linha.criado_em === '2026-12-26 12:30:00',
      );

      expect(empatados.map((linha) => linha.id)).toEqual(['3827', '10600']);
    });

    it('limita a 5 comentarios por PIAP, mesmo pedindo varios PIAPs', async () => {
      const repository = app.get(PiapsRepository);
      const ids = Array.from({ length: 30 }, (_, i) => String(i + 1));

      const linhas = await repository.listarComentarios(ids, 5);
      const porPiap = new Map<string, number>();
      for (const linha of linhas) {
        porPiap.set(linha.piap_id, (porPiap.get(linha.piap_id) ?? 0) + 1);
      }

      expect(Math.max(...porPiap.values())).toBeLessThanOrEqual(5);
    });

    it('nunca devolve mais de uma linha por comentario e traz o nome do autor', async () => {
      const repository = app.get(PiapsRepository);

      const linhas = await repository.listarComentarios(
        ['1', '2', '3', '5'],
        5,
      );
      const ids = linhas.map((linha) => linha.id);

      expect(new Set(ids).size).toBe(ids.length);
      expect(linhas.every((linha) => linha.autor.length > 0)).toBe(true);
    });
  });

  describe('indices de apoio', () => {
    it('existem no banco', async () => {
      const resultado = await app
        .get(DatabaseService)
        .query<{ indexname: string }>(
          `SELECT indexname FROM pg_indexes WHERE tablename IN ('piap', 'comentario', 'escalonamento')`,
        );
      const nomes = resultado.rows.map((linha) => linha.indexname);

      expect(nomes).toEqual(
        expect.arrayContaining([
          'idx_escalonamento_piap_id',
          'idx_comentario_entidade_recentes',
          'idx_piap_status_maiusculo_id',
        ]),
      );
    });

    it('escalonamentos por PIAP usam o indice, e nao varrem a tabela', async () => {
      const texto = await plano(
        app,
        `SELECT id FROM escalonamento WHERE piap_id = ANY('{1,2,3,4,5,6,7,8,9,10,11,12}'::bigint[]) ORDER BY piap_id, id`,
      );

      expect(texto).toContain('idx_escalonamento_piap_id');
      expect(texto).not.toContain('Seq Scan');
    });

    it('comentarios de um PIAP usam o indice, e nao varrem a tabela', async () => {
      const texto = await plano(
        app,
        `SELECT id FROM comentario WHERE entidade_tipo = 'PIAP' AND entidade_id = 1 ORDER BY criado_em DESC, id ASC LIMIT 5`,
      );

      expect(texto).toContain('idx_comentario_entidade_recentes');
      expect(texto).not.toContain('Seq Scan');
    });
  });
});
