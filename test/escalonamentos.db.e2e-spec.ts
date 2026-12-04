import request from 'supertest';
import legado from './fixtures/escalonamentos-legado.json';
import {
  descreverIndicesDeApoio,
  suiteComBancoReal,
  usarBancoReal,
} from './support/banco-real';

suiteComBancoReal('GET /api/escalonamentos (integracao, Postgres real)', () => {
  const app = usarBancoReal();

  it('devolve exatamente os mesmos itens que o legado', async () => {
    const res = await request(app().getHttpServer())
      .get('/api/escalonamentos')
      .expect(200);

    expect(res.body.total).toBe(legado.total);
    expect(res.body.itens).toEqual(legado.itens);
  });

  it('resolve tudo em uma unica consulta', async () => {
    const res = await request(app().getHttpServer())
      .get('/api/escalonamentos')
      .expect(200);

    expect(res.body.consultas_sql).toBe(1);
  });

  it('filtra por origem e destino', async () => {
    const res = await request(app().getHttpServer())
      .get('/api/escalonamentos?nivelOrigem=n3&nivelDestino=N4')
      .expect(200);

    expect(res.body.total).toBeGreaterThan(0);
    for (const item of res.body.itens) {
      expect(item.nivel_origem).toBe('N3');
      expect(item.nivel_destino).toBe('N4');
    }
  });

  it('preserva a cadeia de escalonamento anterior', async () => {
    const res = await request(app().getHttpServer())
      .get('/api/escalonamentos')
      .expect(200);

    const encadeado = res.body.itens.find(
      (item: { id: number }) => item.id === 5,
    );
    expect(encadeado.campo_escalonado_id).toBe(4);
    expect(encadeado.escalonamento_anterior).toEqual({
      id: 4,
      nivel_origem: 'N3',
      nivel_destino: 'N4',
    });
  });

  it('400 para nivel invalido', async () => {
    const res = await request(app().getHttpServer())
      .get('/api/escalonamentos?nivelOrigem=N9')
      .expect(400);

    expect(res.body).toEqual({ erro: 'nivelOrigem inválido' });
  });

  descreverIndicesDeApoio(
    app,
    ['escalonamento'],
    ['idx_escalonamento_origem_destino_id', 'idx_escalonamento_destino_id'],
    [
      {
        descricao: 'filtro por origem sem resultados',
        sql: `SELECT id FROM escalonamento WHERE nivel_origem = 'N5' ORDER BY id LIMIT 15`,
        indice: 'idx_escalonamento_origem_destino_id',
      },
      {
        descricao: 'filtro por destino sem resultados',
        sql: `SELECT id FROM escalonamento WHERE nivel_destino = 'N1' ORDER BY id LIMIT 15`,
        indice: 'idx_escalonamento_destino_id',
      },
    ],
  );
});
