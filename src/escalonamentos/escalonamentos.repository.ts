import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import {
  EscalonamentoRow,
  FiltrosEscalonamentos,
} from './escalonamentos.types';

const SELECT_ESCALONAMENTOS = `
  SELECT
    e.id,
    e.piap_id,
    COALESCE(e.nivel_origem, '') AS nivel_origem,
    COALESCE(e.nivel_destino, '') AS nivel_destino,
    e.campo_escalonado_id,
    COALESCE(e.motivo, '') AS motivo,
    to_char(e.criado_em, 'YYYY-MM-DD HH24:MI:SS') AS criado_em,
    a.id AS anterior_id,
    a.nivel_origem AS anterior_nivel_origem,
    a.nivel_destino AS anterior_nivel_destino,
    p.id AS piap_encontrado_id,
    p.problema AS piap_problema,
    p.status AS piap_status,
    p.planta_id AS piap_planta_id
  FROM escalonamento e
  LEFT JOIN escalonamento a ON a.id = e.campo_escalonado_id
  LEFT JOIN piap p ON p.id = e.piap_id
`;

@Injectable()
export class EscalonamentosRepository {
  constructor(private readonly database: DatabaseService) {}

  async listar(
    filtros: FiltrosEscalonamentos,
    limite: number,
  ): Promise<EscalonamentoRow[]> {
    const condicoes: string[] = [];
    const parametros: unknown[] = [];

    if (filtros.nivelOrigem) {
      parametros.push(filtros.nivelOrigem);
      condicoes.push(`e.nivel_origem = $${parametros.length}`);
    }

    if (filtros.nivelDestino) {
      parametros.push(filtros.nivelDestino);
      condicoes.push(`e.nivel_destino = $${parametros.length}`);
    }

    parametros.push(limite);

    const where =
      condicoes.length > 0 ? `WHERE ${condicoes.join(' AND ')}` : '';
    const texto = `${SELECT_ESCALONAMENTOS} ${where} ORDER BY e.id ASC LIMIT $${parametros.length}`;

    const resultado = await this.database.query<EscalonamentoRow>(
      texto,
      parametros,
      'escalonamentos.listar',
    );
    return resultado.rows;
  }
}
