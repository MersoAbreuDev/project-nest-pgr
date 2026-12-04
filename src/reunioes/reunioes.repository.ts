import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { Turno } from './filtro-turno';
import { FiltrosReunioes, ReuniaoRow } from './reunioes.types';

const CONDICAO_POR_TURNO: Readonly<Record<Turno, string>> = {
  MANHA: 'EXTRACT(HOUR FROM inicio) >= 6 AND EXTRACT(HOUR FROM inicio) < 14',
  TARDE: 'EXTRACT(HOUR FROM inicio) >= 14 AND EXTRACT(HOUR FROM inicio) < 22',
  NOITE: '(EXTRACT(HOUR FROM inicio) >= 22 OR EXTRACT(HOUR FROM inicio) < 6)',
};

const COLUNAS_DA_PAGINA = `
  id, planta_id, nivel, data_reuniao, dia_semana, inicio, fim, status,
  campo_timer_segundos, resumo_texto
`;

const SELECT_REUNIOES = `
  SELECT
    r.id,
    COALESCE(r.planta_id, 0) AS planta_id,
    CASE
      WHEN pl.id IS NULL THEN 'Unidade #' || COALESCE(r.planta_id, 0)
      ELSE COALESCE(pl.nome, 'Planta') || ' (' || COALESCE(pl.codigo, 'N/A') || ')'
    END AS planta_nome,
    COALESCE(r.nivel, 'N1') AS nivel,
    COALESCE(to_char(r.data_reuniao, 'YYYY-MM-DD'), '') AS data_reuniao,
    COALESCE(r.dia_semana, '') AS dia_semana,
    COALESCE(to_char(r.inicio, 'YYYY-MM-DD HH24:MI:SS'), '') AS inicio,
    COALESCE(to_char(r.fim, 'YYYY-MM-DD HH24:MI:SS'), '') AS fim,
    COALESCE(r.status, 'ABERTA') AS status,
    COALESCE(r.campo_timer_segundos, 0) AS campo_timer_segundos,
    COALESCE(r.resumo_texto, '') AS resumo_texto,
    pu.total AS total_participantes,
    pu.presentes AS total_presentes,
    pi.total AS total_piaps,
    pa.abertos AS total_planos_abertos
`;

const JUNCOES_DA_PAGINA = `
  LEFT JOIN planta pl ON pl.id = r.planta_id
  LEFT JOIN LATERAL (
    SELECT
      count(*)::int AS total,
      (count(*) FILTER (WHERE ru.presente))::int AS presentes
    FROM reuniao_usuario ru
    WHERE ru.reuniao_id = r.id
  ) pu ON true
  LEFT JOIN LATERAL (
    SELECT count(*)::int AS total
    FROM piap p
    WHERE p.reuniao_id = r.id
  ) pi ON true
  LEFT JOIN LATERAL (
    SELECT (count(*) FILTER (
      WHERE NOT COALESCE(a.concluido, false)
        AND UPPER(COALESCE(a.status, '')) NOT IN ('CONCLUIDO', 'CANCELADO')
    ))::int AS abertos
    FROM plano_acao a
    WHERE a.reuniao_id = r.id
  ) pa ON true
`;

@Injectable()
export class ReunioesRepository {
  constructor(private readonly database: DatabaseService) {}

  async listar(
    filtros: FiltrosReunioes,
    limite: number,
  ): Promise<ReuniaoRow[]> {
    const condicoes: string[] = [];
    const parametros: unknown[] = [];

    if (filtros.plantaId !== undefined) {
      parametros.push(filtros.plantaId);
      condicoes.push(`planta_id = $${parametros.length}`);
    }

    if (filtros.nivel) {
      parametros.push(filtros.nivel);
      condicoes.push(`nivel = $${parametros.length}`);
    }

    if (filtros.turno) {
      condicoes.push(CONDICAO_POR_TURNO[filtros.turno]);
    }

    parametros.push(limite);

    const where =
      condicoes.length > 0 ? `WHERE ${condicoes.join(' AND ')}` : '';
    const pagina = `
      SELECT ${COLUNAS_DA_PAGINA}
      FROM reuniao
      ${where}
      ORDER BY id ASC
      LIMIT $${parametros.length}
    `;
    const texto = `${SELECT_REUNIOES} FROM (${pagina}) r ${JUNCOES_DA_PAGINA} ORDER BY r.id ASC`;

    const resultado = await this.database.query<ReuniaoRow>(
      texto,
      parametros,
      'reunioes.listar',
    );
    return resultado.rows;
  }
}
