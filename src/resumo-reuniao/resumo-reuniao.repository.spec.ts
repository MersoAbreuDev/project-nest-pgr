import { DatabaseService } from '../database/database.service';
import { ResumoReuniaoRepository } from './resumo-reuniao.repository';

function criarRepository(rows: unknown[] = []) {
  const query = jest.fn().mockResolvedValue({ rows });
  const repository = new ResumoReuniaoRepository({
    query,
  } as unknown as DatabaseService);
  return { repository, query };
}

function sqlExecutado(query: jest.Mock): string {
  return (query.mock.calls[0][0] as string).replaceAll(/\s+/g, ' ').trim();
}

describe('ResumoReuniaoRepository', () => {
  it('executa uma unica consulta nomeada com o id como parametro', async () => {
    const linha = { id: '5' };
    const { repository, query } = criarRepository([linha]);

    await expect(repository.buscar('5')).resolves.toBe(linha);

    expect(query).toHaveBeenCalledTimes(1);
    expect(query.mock.calls[0][1]).toEqual(['5']);
    expect(query.mock.calls[0][2]).toBe('resumo.reuniao');
    expect(sqlExecutado(query)).toContain('WHERE r.id = $1::bigint');
  });

  it('devolve indefinido quando a reuniao nao existe', async () => {
    const { repository } = criarRepository([]);

    await expect(repository.buscar('99')).resolves.toBeUndefined();
  });

  it('nao concatena o id no SQL', async () => {
    const { repository, query } = criarRepository();

    await repository.buscar('5; DROP TABLE reuniao');

    expect(sqlExecutado(query)).not.toContain('DROP TABLE');
  });

  it.each([
    ['participantes', 'ORDER BY ru.pessoa_id'],
    ['pilares', 'ORDER BY rp.pilar_id'],
    ['indicadores', 'ORDER BY v.id'],
    ['planos de acao', 'ORDER BY a.id'],
    ['comentarios dos planos', 'ORDER BY c.id'],
    ['PIAPs', 'ORDER BY p.id'],
    ['escalonamentos', 'ORDER BY e.id'],
  ])('ordena %s de forma explicita', async (_secao, ordem) => {
    const { repository, query } = criarRepository();

    await repository.buscar('5');

    expect(sqlExecutado(query)).toContain(ordem);
  });

  it.each([
    "COALESCE(r.nivel, 'N1')",
    "COALESCE(r.status, '')",
    'COALESCE(r.campo_timer_segundos, 0)',
    "to_char(r.inicio, 'YYYY-MM-DD HH24:MI:SS')",
    "COALESCE(pe.nome, 'Desconhecido')",
    "COALESCE(ru.papel, 'PARTICIPANTE')",
    "COALESCE(pi.descricao, 'Pilar')",
    "COALESCE(i.nome, 'KPI')",
    "COALESCE(i.unidade, '%')",
    "COALESCE(v.origem, 'SISTEMA')",
    "COALESCE(pe.nome, 'N/A')",
  ])('aplica o valor padrao do legado no SQL: %s', async (trecho) => {
    const { repository, query } = criarRepository();

    await repository.buscar('5');

    expect(sqlExecutado(query)).toContain(trecho);
  });

  it('busca cada secao pela chave da reuniao, dos planos ou dos PIAPs, sem consulta por item', async () => {
    const { repository, query } = criarRepository();

    await repository.buscar('5');

    const sql = sqlExecutado(query);
    expect(sql).toContain('WHERE ru.reuniao_id = r.id');
    expect(sql).toContain('WHERE rp.reuniao_id = r.id');
    expect(sql).toContain('WHERE v.reuniao_id = r.id');
    expect(sql).toContain('WHERE a.reuniao_id = r.id');
    expect(sql).toContain(
      "WHERE c.entidade_tipo = 'PLANO' AND c.entidade_id = a.id",
    );
    expect(sql).toContain('WHERE p.reuniao_id = r.id');
    expect(sql).toContain('WHERE e.piap_id = p.id');
    expect(sql).toContain(
      "WHERE c.entidade_tipo = 'REUNIAO' AND c.entidade_id = r.id",
    );
  });
});
