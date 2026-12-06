import { DatabaseService } from '../database/database.service';
import { DashboardRepository } from './dashboard.repository';

function criarRepository(rows: unknown[] = []) {
  const query = jest.fn().mockResolvedValue({ rows });
  const repository = new DashboardRepository({
    query,
  } as unknown as DatabaseService);
  return { repository, query };
}

function sqlExecutado(query: jest.Mock): string {
  return (query.mock.calls[0][0] as string).replaceAll(/\s+/g, ' ').trim();
}

describe('DashboardRepository', () => {
  describe('buscarPlanta', () => {
    it('busca a planta pelo id como parametro e a identifica pelo nome', async () => {
      const { repository, query } = criarRepository([
        { id: 2, nome: 'Beta', codigo: 'PL-02' },
      ]);

      await expect(repository.buscarPlanta(2)).resolves.toEqual({
        id: 2,
        nome: 'Beta',
        codigo: 'PL-02',
      });

      expect(sqlExecutado(query)).toContain('WHERE id = $1');
      expect(query.mock.calls[0][1]).toEqual([2]);
      expect(query.mock.calls[0][2]).toBe('dashboard.planta');
    });

    it('devolve indefinido quando a planta nao existe', async () => {
      const { repository } = criarRepository([]);

      await expect(repository.buscarPlanta(99)).resolves.toBeUndefined();
    });

    it('aplica os valores padrao do legado para nome e codigo nulos', async () => {
      const { repository, query } = criarRepository();

      await repository.buscarPlanta(1);

      expect(sqlExecutado(query)).toContain("COALESCE(nome, 'Planta')");
      expect(sqlExecutado(query)).toContain("COALESCE(codigo, 'N/A')");
    });
  });

  describe('listarSnapshots', () => {
    it('executa uma unica consulta nomeada com planta e limite como parametros', async () => {
      const linhas = [{ snapshot_id: '1' }];
      const { repository, query } = criarRepository(linhas);

      await expect(repository.listarSnapshots(2, 10)).resolves.toBe(linhas);

      expect(query).toHaveBeenCalledTimes(1);
      expect(query.mock.calls[0][1]).toEqual([2, 10]);
      expect(query.mock.calls[0][2]).toBe('dashboard.snapshots');
    });

    it('recorta os snapshots mais recentes antes de buscar as medicoes', async () => {
      const { repository, query } = criarRepository();

      await repository.listarSnapshots(2, 10);

      expect(sqlExecutado(query)).toContain(
        'WHERE planta_id = $1 ORDER BY periodo DESC, id DESC LIMIT $2',
      );
    });

    it('limita a 8 medicoes por snapshot, em ordem de id', async () => {
      const { repository, query } = criarRepository();

      await repository.listarSnapshots(2, 10);

      expect(sqlExecutado(query)).toContain(
        'WHERE planta_id = s.planta_id AND periodo = s.periodo ORDER BY id ASC LIMIT 8',
      );
    });

    it('busca a meta do periodo por medicao sem consulta por item', async () => {
      const { repository, query } = criarRepository();

      await repository.listarSnapshots(2, 10);

      const sql = sqlExecutado(query);
      expect(sql).toContain('FROM meta_indicador');
      expect(sql).toContain('indicador_id = v.indicador_id');
      expect(sql).toContain('LEFT JOIN indicador i ON i.id = v.indicador_id');
    });

    it('ordena do snapshot mais recente para o mais antigo', async () => {
      const { repository, query } = criarRepository();

      await repository.listarSnapshots(2, 10);

      expect(sqlExecutado(query)).toContain(
        'ORDER BY s.periodo DESC, s.id DESC, v.id ASC',
      );
    });

    it('nunca coloca valores do usuario no texto da consulta', async () => {
      const { repository, query } = criarRepository();

      await repository.listarSnapshots(4242, 17);

      expect(sqlExecutado(query)).not.toContain('4242');
      expect(sqlExecutado(query)).not.toContain('17');
    });
  });
});
