import { numeroComoLegado } from '../common/texto/numero-como-legado';
import {
  KpiDoSnapshot,
  SnapshotDoDashboard,
  SnapshotMedicaoRow,
} from './dashboard.types';
import { calcularSemaforo } from './semaforo';
import { interpretarTendencia } from './tendencia';

const NOME_DESCONHECIDO = 'Desconhecido';
const UNIDADE_PADRAO = '%';
const TIPO_PERIODO_PADRAO = 'DIA';
const ORIGEM_PADRAO = 'SISTEMA';

function textoPreenchido(texto: string | null): texto is string {
  return texto !== null && texto.trim() !== '';
}

function metaDaMedicao(row: SnapshotMedicaoRow): number {
  const metaPadrao =
    row.indicador_encontrado_id === null ? 0 : (row.indicador_meta ?? 0);
  if (row.meta_id === null) {
    return metaPadrao;
  }
  return numeroComoLegado(row.meta_valor) ?? metaPadrao;
}

function tipoPeriodoDaMedicao(row: SnapshotMedicaoRow): string {
  return row.meta_id !== null && textoPreenchido(row.meta_tipo_periodo)
    ? row.meta_tipo_periodo
    : TIPO_PERIODO_PADRAO;
}

export function paraKpi(row: SnapshotMedicaoRow): KpiDoSnapshot {
  const encontrado = row.indicador_encontrado_id !== null;
  const nome = encontrado
    ? (row.indicador_nome ?? NOME_DESCONHECIDO)
    : NOME_DESCONHECIDO;
  const real = row.real ?? 0;
  const override = textoPreenchido(row.override_valor)
    ? (numeroComoLegado(row.override_valor) ?? null)
    : null;
  const valorEfetivo = override ?? real;

  return {
    medicao_id: Number(row.medicao_id),
    indicador_id: row.indicador_id ?? 0,
    nome,
    unidade: encontrado
      ? (row.indicador_unidade ?? UNIDADE_PADRAO)
      : UNIDADE_PADRAO,
    real,
    acumulado: row.acumulado ?? 0,
    override_valor: override,
    valor_efetivo: valorEfetivo,
    meta: metaDaMedicao(row),
    tipo_periodo: tipoPeriodoDaMedicao(row),
    origem: row.origem ?? ORIGEM_PADRAO,
    semaforo: encontrado
      ? calcularSemaforo(
          nome,
          valorEfetivo,
          row.limite_verde ?? 0,
          row.limite_amarelo ?? 0,
        )
      : 'VERDE',
  };
}

export function paraSnapshots(
  linhas: SnapshotMedicaoRow[],
): SnapshotDoDashboard[] {
  const snapshots = new Map<string, SnapshotDoDashboard>();
  let oeeAnterior = -1;

  for (const linha of linhas) {
    let snapshot = snapshots.get(linha.snapshot_id);
    if (snapshot === undefined) {
      const oee = linha.oee ?? 0;
      snapshot = {
        id: Number(linha.snapshot_id),
        planta_id: linha.planta_id ?? 0,
        periodo: linha.periodo,
        delay: linha.delay ?? 0,
        speed_loss: linha.speed_loss ?? 0,
        waste: linha.waste ?? 0,
        oee,
        tendencia: interpretarTendencia(linha.kpi_json, oee, oeeAnterior),
        recalculado: linha.recalculado ?? false,
        kpis: [],
      };
      oeeAnterior = oee;
      snapshots.set(linha.snapshot_id, snapshot);
    }

    if (linha.medicao_id !== null) {
      snapshot.kpis.push(paraKpi(linha));
    }
  }

  return [...snapshots.values()];
}
