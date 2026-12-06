import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { LIMITE_MEDICOES_POR_SNAPSHOT } from './dashboard.constants';
import { PlantaRow, SnapshotMedicaoRow } from './dashboard.types';

const SELECT_PLANTA = `
  SELECT id, COALESCE(nome, 'Planta') AS nome, COALESCE(codigo, 'N/A') AS codigo
  FROM planta
  WHERE id = $1
`;

const SELECT_SNAPSHOTS = `
  SELECT
    s.id AS snapshot_id,
    s.planta_id,
    COALESCE(to_char(s.periodo, 'YYYY-MM-DD'), '') AS periodo,
    s.delay,
    s.speed_loss,
    s.waste,
    s.oee,
    s.kpi_json,
    s.recalculado,
    v.id AS medicao_id,
    v.indicador_id,
    i.id AS indicador_encontrado_id,
    i.nome AS indicador_nome,
    i.unidade AS indicador_unidade,
    i.meta AS indicador_meta,
    i.limite_verde,
    i.limite_amarelo,
    v.real,
    v.acumulado,
    v.override_valor,
    v.origem,
    m.id AS meta_id,
    m.valor AS meta_valor,
    m.tipo_periodo AS meta_tipo_periodo
  FROM (
    SELECT id, planta_id, periodo, delay, speed_loss, waste, oee, kpi_json, recalculado
    FROM dashboard_snapshot
    WHERE planta_id = $1
    ORDER BY periodo DESC, id DESC
    LIMIT $2
  ) s
  LEFT JOIN LATERAL (
    SELECT id, indicador_id, real, acumulado, override_valor, origem
    FROM indicador_valor
    WHERE planta_id = s.planta_id AND periodo = s.periodo
    ORDER BY id ASC
    LIMIT ${LIMITE_MEDICOES_POR_SNAPSHOT}
  ) v ON true
  LEFT JOIN indicador i ON i.id = v.indicador_id
  LEFT JOIN LATERAL (
    SELECT id, valor, tipo_periodo
    FROM meta_indicador
    WHERE planta_id = s.planta_id
      AND indicador_id = v.indicador_id
      AND periodo = s.periodo
    ORDER BY id ASC
    LIMIT 1
  ) m ON v.id IS NOT NULL
  ORDER BY s.periodo DESC, s.id DESC, v.id ASC
`;

@Injectable()
export class DashboardRepository {
  constructor(private readonly database: DatabaseService) {}

  async buscarPlanta(plantaId: number): Promise<PlantaRow | undefined> {
    const resultado = await this.database.query<PlantaRow>(
      SELECT_PLANTA,
      [plantaId],
      'dashboard.planta',
    );
    return resultado.rows[0];
  }

  async listarSnapshots(
    plantaId: number,
    limite: number,
  ): Promise<SnapshotMedicaoRow[]> {
    const resultado = await this.database.query<SnapshotMedicaoRow>(
      SELECT_SNAPSHOTS,
      [plantaId, limite],
      'dashboard.snapshots',
    );
    return resultado.rows;
  }
}
