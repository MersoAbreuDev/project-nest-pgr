import { DatabaseService } from '../database/database.service';
import { EscalonamentosRepository } from './escalonamentos.repository';
import { EscalonamentoRow } from './escalonamentos.types';

function criarRepository(rows: EscalonamentoRow[] = []) {
  const query = jest.fn().mockResolvedValue({ rows });
  const repository = new EscalonamentosRepository({
    query,
  } as unknown as DatabaseService);
  return { repository, query };
}

function sqlExecutado(query: jest.Mock): string {
  return (query.mock.calls[0][0] as string).replace(/\s+/g, ' ').trim();
}

describe('EscalonamentosRepository', () => {
  it('sem filtros: nao usa WHERE e passa so o limite como parametro', async () => {
    const { repository, query } = criarRepository();

    await repository.listar({}, 15);

    expect(sqlExecutado(query)).not.toContain('WHERE');
    expect(sqlExecutado(query)).toContain('ORDER BY e.id ASC LIMIT $1');
    expect(query.mock.calls[0][1]).toEqual([15]);
  });

  it('identifica a consulta pelo nome para metricas e rastreamento', async () => {
    const { repository, query } = criarRepository();

    await repository.listar({}, 15);

    expect(query.mock.calls[0][2]).toBe('escalonamentos.listar');
  });

  it('filtra por origem com parametro posicional', async () => {
    const { repository, query } = criarRepository();

    await repository.listar({ nivelOrigem: 'N3' }, 15);

    expect(sqlExecutado(query)).toContain('WHERE e.nivel_origem = $1');
    expect(sqlExecutado(query)).toContain('LIMIT $2');
    expect(query.mock.calls[0][1]).toEqual(['N3', 15]);
  });

  it('filtra por destino com parametro posicional', async () => {
    const { repository, query } = criarRepository();

    await repository.listar({ nivelDestino: 'N5' }, 10);

    expect(sqlExecutado(query)).toContain('WHERE e.nivel_destino = $1');
    expect(query.mock.calls[0][1]).toEqual(['N5', 10]);
  });

  it('combina origem e destino com AND', async () => {
    const { repository, query } = criarRepository();

    await repository.listar({ nivelOrigem: 'N3', nivelDestino: 'N4' }, 15);

    expect(sqlExecutado(query)).toContain(
      'WHERE e.nivel_origem = $1 AND e.nivel_destino = $2',
    );
    expect(sqlExecutado(query)).toContain('LIMIT $3');
    expect(query.mock.calls[0][1]).toEqual(['N3', 'N4', 15]);
  });

  it('nunca coloca valores do usuario no texto da consulta', async () => {
    const { repository, query } = criarRepository();

    await repository.listar({ nivelOrigem: 'N1', nivelDestino: 'N2' }, 15);

    expect(sqlExecutado(query)).not.toMatch(/'N1'|'N2'/);
  });

  it('resolve piap e escalonamento anterior na mesma consulta', async () => {
    const { repository, query } = criarRepository();

    await repository.listar({}, 15);

    expect(query).toHaveBeenCalledTimes(1);
    expect(sqlExecutado(query)).toContain(
      'LEFT JOIN escalonamento a ON a.id = e.campo_escalonado_id',
    );
    expect(sqlExecutado(query)).toContain(
      'LEFT JOIN piap p ON p.id = e.piap_id',
    );
  });

  it('devolve as linhas do banco', async () => {
    const rows = [{ id: '1' }] as EscalonamentoRow[];
    const { repository } = criarRepository(rows);

    await expect(repository.listar({}, 15)).resolves.toBe(rows);
  });

  it('propaga a falha do banco', async () => {
    const query = jest.fn().mockRejectedValue(new Error('falhou'));
    const repository = new EscalonamentosRepository({
      query,
    } as unknown as DatabaseService);

    await expect(repository.listar({}, 15)).rejects.toThrow('falhou');
  });
});
