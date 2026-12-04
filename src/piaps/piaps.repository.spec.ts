import { DatabaseService } from '../database/database.service';
import { PiapsRepository } from './piaps.repository';

function criarRepository(rows: unknown[] = []) {
  const query = jest.fn().mockResolvedValue({ rows });
  const repository = new PiapsRepository({
    query,
  } as unknown as DatabaseService);
  return { repository, query };
}

function sql(query: jest.Mock): string {
  return (query.mock.calls[0][0] as string).replace(/\s+/g, ' ').trim();
}

describe('PiapsRepository', () => {
  describe('listar', () => {
    it('sem filtros: nao usa WHERE e passa so o limite', async () => {
      const { repository, query } = criarRepository();

      await repository.listar({}, 12);

      expect(sql(query)).not.toContain('WHERE');
      expect(sql(query)).toContain('ORDER BY p.id ASC LIMIT $1');
      expect(query.mock.calls[0][1]).toEqual([12]);
    });

    it('junta o autor na mesma consulta, sem buscar pessoa por PIAP', async () => {
      const { repository, query } = criarRepository();

      await repository.listar({}, 12);

      expect(sql(query)).toContain(
        'LEFT JOIN pessoa pe ON pe.id = p.criado_por',
      );
    });

    it('filtra por status comparando em maiusculas, com parametro posicional', async () => {
      const { repository, query } = criarRepository();

      await repository.listar({ status: 'ABERTO' }, 12);

      expect(sql(query)).toContain('WHERE UPPER(p.status) = $1');
      expect(sql(query)).toContain('LIMIT $2');
      expect(query.mock.calls[0][1]).toEqual(['ABERTO', 12]);
    });

    it('filtra top3 verdadeiro sem parametro', async () => {
      const { repository, query } = criarRepository();

      await repository.listar({ top3: true }, 12);

      expect(sql(query)).toContain('WHERE p.top3 = TRUE');
      expect(query.mock.calls[0][1]).toEqual([12]);
    });

    it('filtra top3 falso sem parametro', async () => {
      const { repository, query } = criarRepository();

      await repository.listar({ top3: false }, 12);

      expect(sql(query)).toContain('WHERE p.top3 = FALSE');
    });

    it('combina status e top3 com AND', async () => {
      const { repository, query } = criarRepository();

      await repository.listar({ status: 'ABERTO', top3: true }, 12);

      expect(sql(query)).toContain(
        'WHERE UPPER(p.status) = $1 AND p.top3 = TRUE',
      );
      expect(query.mock.calls[0][1]).toEqual(['ABERTO', 12]);
    });

    it('nunca coloca o valor do filtro dentro do texto SQL', async () => {
      const { repository, query } = criarRepository();

      await repository.listar({ status: 'VALOR_SENSIVEL' }, 12);

      expect(sql(query)).not.toContain('VALOR_SENSIVEL');
    });

    it('aplica os valores padrao do legado para campos nulos', async () => {
      const { repository, query } = criarRepository();

      await repository.listar({}, 12);

      expect(sql(query)).toContain("COALESCE(p.problema, '')");
      expect(sql(query)).toContain('COALESCE(p.planta_id, 0)');
      expect(sql(query)).toContain('COALESCE(p.top3, FALSE)');
      expect(sql(query)).toContain(
        "to_char(p.criado_em, 'YYYY-MM-DD HH24:MI:SS')",
      );
    });

    it('identifica a consulta pelo nome e devolve as linhas', async () => {
      const linhas = [{ id: '1' }];
      const { repository, query } = criarRepository(linhas);

      await expect(repository.listar({}, 12)).resolves.toBe(linhas);

      expect(query.mock.calls[0][2]).toBe('piaps.listar');
    });
  });

  describe('listarEscalonamentos', () => {
    it('busca os escalonamentos de todos os PIAPs de uma vez', async () => {
      const linhas = [{ id: '1' }];
      const { repository, query } = criarRepository(linhas);

      await expect(repository.listarEscalonamentos(['1', '2'])).resolves.toBe(
        linhas,
      );

      expect(query).toHaveBeenCalledTimes(1);
      expect(sql(query)).toContain('WHERE e.piap_id = ANY($1::bigint[])');
      expect(sql(query)).toContain('ORDER BY e.piap_id ASC, e.id ASC');
      expect(query.mock.calls[0][1]).toEqual([['1', '2']]);
      expect(query.mock.calls[0][2]).toBe('piaps.escalonamentos');
    });

    it('aplica os padroes do legado para niveis e motivo nulos', async () => {
      const { repository, query } = criarRepository();

      await repository.listarEscalonamentos(['1']);

      expect(sql(query)).toContain("COALESCE(e.nivel_origem, 'N1')");
      expect(sql(query)).toContain("COALESCE(e.nivel_destino, 'N2')");
      expect(sql(query)).toContain("COALESCE(e.motivo, '')");
    });
  });

  describe('listarComentarios', () => {
    it('busca os comentarios recentes de todos os PIAPs com o autor, em uma consulta', async () => {
      const linhas = [{ id: '1' }];
      const { repository, query } = criarRepository(linhas);

      await expect(repository.listarComentarios(['1', '2'], 5)).resolves.toBe(
        linhas,
      );

      expect(query).toHaveBeenCalledTimes(1);
      expect(sql(query)).toContain('unnest($1::bigint[])');
      expect(sql(query)).toContain('CROSS JOIN LATERAL');
      expect(sql(query)).toContain("entidade_tipo = 'PIAP'");
      expect(sql(query)).toContain('LIMIT $2');
      expect(sql(query)).toContain(
        'LEFT JOIN pessoa pe ON pe.id = c.pessoa_id',
      );
      expect(query.mock.calls[0][1]).toEqual([['1', '2'], 5]);
      expect(query.mock.calls[0][2]).toBe('piaps.comentarios');
    });

    it('ordena do mais recente para o mais antigo, desempatando por id', async () => {
      const { repository, query } = criarRepository();

      await repository.listarComentarios(['1'], 5);

      expect(sql(query)).toContain('ORDER BY criado_em DESC, id ASC LIMIT $2');
      expect(sql(query)).toContain(
        'ORDER BY ids.piap_id ASC, c.criado_em DESC, c.id ASC',
      );
    });

    it('usa N/A quando o autor nao e encontrado', async () => {
      const { repository, query } = criarRepository();

      await repository.listarComentarios(['1'], 5);

      expect(sql(query)).toContain("COALESCE(pe.nome, 'N/A') AS autor");
    });
  });
});
