import { DatabaseService } from '../database/database.service';
import { ReunioesRepository } from './reunioes.repository';
import { ReuniaoRow } from './reunioes.types';

function criarRepository(rows: ReuniaoRow[] = []) {
  const query = jest.fn().mockResolvedValue({ rows });
  const repository = new ReunioesRepository({
    query,
  } as unknown as DatabaseService);
  return { repository, query };
}

function sqlExecutado(query: jest.Mock): string {
  return (query.mock.calls[0][0] as string).replaceAll(/\s+/g, ' ').trim();
}

describe('ReunioesRepository', () => {
  it('sem filtros: nao usa WHERE e passa so o limite como parametro', async () => {
    const { repository, query } = criarRepository();

    await repository.listar({}, 12);

    expect(sqlExecutado(query)).not.toContain('WHERE planta_id');
    expect(sqlExecutado(query)).not.toContain('WHERE nivel');
    expect(sqlExecutado(query)).toContain('ORDER BY id ASC LIMIT $1');
    expect(query.mock.calls[0][1]).toEqual([12]);
  });

  it('devolve as linhas do banco', async () => {
    const linhas = [{ id: '1' }] as ReuniaoRow[];
    const { repository } = criarRepository(linhas);

    await expect(repository.listar({}, 12)).resolves.toBe(linhas);
  });

  it('identifica a consulta pelo nome para metricas e rastreamento', async () => {
    const { repository, query } = criarRepository();

    await repository.listar({}, 12);

    expect(query.mock.calls[0][2]).toBe('reunioes.listar');
  });

  it('executa uma unica consulta', async () => {
    const { repository, query } = criarRepository();

    await repository.listar({ plantaId: 1, nivel: 'N1', turno: 'NOITE' }, 12);

    expect(query).toHaveBeenCalledTimes(1);
  });

  it('filtra por planta com parametro posicional', async () => {
    const { repository, query } = criarRepository();

    await repository.listar({ plantaId: 7 }, 12);

    expect(sqlExecutado(query)).toContain('WHERE planta_id = $1');
    expect(sqlExecutado(query)).toContain('LIMIT $2');
    expect(query.mock.calls[0][1]).toEqual([7, 12]);
  });

  it('aceita planta zero como filtro valido', async () => {
    const { repository, query } = criarRepository();

    await repository.listar({ plantaId: 0 }, 12);

    expect(sqlExecutado(query)).toContain('WHERE planta_id = $1');
    expect(query.mock.calls[0][1]).toEqual([0, 12]);
  });

  it('filtra por nivel com parametro posicional', async () => {
    const { repository, query } = criarRepository();

    await repository.listar({ nivel: 'N3' }, 12);

    expect(sqlExecutado(query)).toContain('WHERE nivel = $1');
    expect(query.mock.calls[0][1]).toEqual(['N3', 12]);
  });

  it('combina planta e nivel com AND', async () => {
    const { repository, query } = criarRepository();

    await repository.listar({ plantaId: 5, nivel: 'N2' }, 12);

    expect(sqlExecutado(query)).toContain(
      'WHERE planta_id = $1 AND nivel = $2',
    );
    expect(sqlExecutado(query)).toContain('LIMIT $3');
    expect(query.mock.calls[0][1]).toEqual([5, 'N2', 12]);
  });

  it.each([
    [
      'MANHA',
      'EXTRACT(HOUR FROM inicio) >= 6 AND EXTRACT(HOUR FROM inicio) < 14',
    ],
    [
      'TARDE',
      'EXTRACT(HOUR FROM inicio) >= 14 AND EXTRACT(HOUR FROM inicio) < 22',
    ],
    [
      'NOITE',
      '(EXTRACT(HOUR FROM inicio) >= 22 OR EXTRACT(HOUR FROM inicio) < 6)',
    ],
  ] as const)(
    'filtra o turno %s pela hora de inicio',
    async (turno, condicao) => {
      const { repository, query } = criarRepository();

      await repository.listar({ turno }, 12);

      expect(sqlExecutado(query)).toContain(`WHERE ${condicao}`);
      expect(query.mock.calls[0][1]).toEqual([12]);
    },
  );

  it('combina todos os filtros e numera os parametros em ordem', async () => {
    const { repository, query } = criarRepository();

    await repository.listar({ plantaId: 8, nivel: 'N1', turno: 'TARDE' }, 12);

    expect(sqlExecutado(query)).toContain(
      'WHERE planta_id = $1 AND nivel = $2 AND EXTRACT(HOUR FROM inicio) >= 14',
    );
    expect(sqlExecutado(query)).toContain('LIMIT $3');
    expect(query.mock.calls[0][1]).toEqual([8, 'N1', 12]);
  });

  it('agrega presenca, PIAPs e planos por reuniao sem consulta por item', async () => {
    const { repository, query } = criarRepository();

    await repository.listar({}, 12);

    const sql = sqlExecutado(query);
    expect(sql).toContain('FROM reuniao_usuario ru WHERE ru.reuniao_id = r.id');
    expect(sql).toContain('FROM piap p WHERE p.reuniao_id = r.id');
    expect(sql).toContain('FROM plano_acao a WHERE a.reuniao_id = r.id');
    expect(sql).toContain('LEFT JOIN planta pl ON pl.id = r.planta_id');
  });

  it('nunca coloca valores do usuario no texto da consulta', async () => {
    const { repository, query } = criarRepository();

    await repository.listar({ plantaId: 4242, nivel: 'N5' }, 12);

    expect(sqlExecutado(query)).not.toContain('4242');
    expect(sqlExecutado(query)).not.toContain("'N5'");
  });
});
