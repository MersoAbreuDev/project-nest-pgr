import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import {
  ComentarioDoPiapRow,
  EscalonamentoDoPiapRow,
  FiltrosPiaps,
  PiapRow,
} from './piaps.types';

const FORMATO_DATA = `'YYYY-MM-DD HH24:MI:SS'`;

const SELECT_PIAPS = `
  SELECT
    p.id,
    COALESCE(p.planta_id, 0) AS planta_id,
    COALESCE(p.reuniao_id, 0) AS reuniao_id,
    pe.id AS autor_id,
    pe.nome AS autor_nome,
    pe.cargo AS autor_cargo,
    COALESCE(p.problema, '') AS problema,
    COALESCE(p.impacto, '') AS impacto,
    COALESCE(p.acao_imediata, '') AS acao_imediata,
    COALESCE(p.top3, FALSE) AS top3,
    COALESCE(p.go_and_see, FALSE) AS go_and_see,
    COALESCE(p.suporte_solicitado, FALSE) AS suporte_solicitado,
    COALESCE(p.status, '') AS status,
    COALESCE(to_char(p.criado_em, ${FORMATO_DATA}), '') AS criado_em
  FROM piap p
  LEFT JOIN pessoa pe ON pe.id = p.criado_por`;

const SELECT_ESCALONAMENTOS_DOS_PIAPS = `
  SELECT
    e.id,
    e.piap_id,
    COALESCE(e.nivel_origem, 'N1') AS nivel_origem,
    COALESCE(e.nivel_destino, 'N2') AS nivel_destino,
    e.campo_escalonado_id,
    COALESCE(e.motivo, '') AS motivo,
    COALESCE(to_char(e.criado_em, ${FORMATO_DATA}), '') AS criado_em
  FROM escalonamento e
  WHERE e.piap_id = ANY($1::bigint[])
  ORDER BY e.piap_id ASC, e.id ASC`;

const SELECT_COMENTARIOS_DOS_PIAPS = `
  SELECT
    c.id,
    ids.piap_id,
    COALESCE(pe.nome, 'N/A') AS autor,
    c.texto,
    COALESCE(to_char(c.criado_em, ${FORMATO_DATA}), '') AS criado_em
  FROM unnest($1::bigint[]) AS ids(piap_id)
  CROSS JOIN LATERAL (
    SELECT id, pessoa_id, texto, criado_em
    FROM comentario
    WHERE entidade_tipo = 'PIAP' AND entidade_id = ids.piap_id
    ORDER BY criado_em DESC, id ASC
    LIMIT $2
  ) c
  LEFT JOIN pessoa pe ON pe.id = c.pessoa_id
  ORDER BY ids.piap_id ASC, c.criado_em DESC, c.id ASC`;

@Injectable()
export class PiapsRepository {
  constructor(private readonly database: DatabaseService) {}

  async listar(filtros: FiltrosPiaps, limite: number): Promise<PiapRow[]> {
    const condicoes: string[] = [];
    const parametros: unknown[] = [];

    if (filtros.status !== undefined) {
      parametros.push(filtros.status);
      condicoes.push(`UPPER(p.status) = $${parametros.length}`);
    }
    if (filtros.top3 !== undefined) {
      condicoes.push(filtros.top3 ? 'p.top3 = TRUE' : 'p.top3 = FALSE');
    }
    parametros.push(limite);

    const where =
      condicoes.length > 0 ? `WHERE ${condicoes.join(' AND ')}` : '';
    const texto = `${SELECT_PIAPS} ${where} ORDER BY p.id ASC LIMIT $${parametros.length}`;

    const resultado = await this.database.query<PiapRow>(
      texto,
      parametros,
      'piaps.listar',
    );
    return resultado.rows;
  }

  async listarEscalonamentos(
    piapIds: string[],
  ): Promise<EscalonamentoDoPiapRow[]> {
    const resultado = await this.database.query<EscalonamentoDoPiapRow>(
      SELECT_ESCALONAMENTOS_DOS_PIAPS,
      [piapIds],
      'piaps.escalonamentos',
    );
    return resultado.rows;
  }

  async listarComentarios(
    piapIds: string[],
    limitePorPiap: number,
  ): Promise<ComentarioDoPiapRow[]> {
    const resultado = await this.database.query<ComentarioDoPiapRow>(
      SELECT_COMENTARIOS_DOS_PIAPS,
      [piapIds, limitePorPiap],
      'piaps.comentarios',
    );
    return resultado.rows;
  }
}
