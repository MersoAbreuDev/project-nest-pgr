import { ApiProperty } from '@nestjs/swagger';
import { Semaforo } from './semaforo';

export interface PlantaRow {
  id: number;
  nome: string;
  codigo: string;
}

export interface SnapshotMedicaoRow {
  snapshot_id: string;
  planta_id: number | null;
  periodo: string;
  delay: number | null;
  speed_loss: number | null;
  waste: number | null;
  oee: number | null;
  kpi_json: unknown;
  recalculado: boolean | null;
  medicao_id: string | null;
  indicador_id: number | null;
  indicador_encontrado_id: number | null;
  indicador_nome: string | null;
  indicador_unidade: string | null;
  indicador_meta: number | null;
  limite_verde: number | null;
  limite_amarelo: number | null;
  real: number | null;
  acumulado: number | null;
  override_valor: string | null;
  origem: string | null;
  meta_id: string | null;
  meta_valor: string | null;
  meta_tipo_periodo: string | null;
}

export class PlantaDoDashboard {
  @ApiProperty({ example: 2 })
  id: number;

  @ApiProperty({ example: 'Unidade Industrial Beta' })
  nome: string;

  @ApiProperty({ example: 'PL-02' })
  codigo: string;
}

export class KpiDoSnapshot {
  @ApiProperty({ example: 8119 })
  medicao_id: number;

  @ApiProperty({ example: 3 })
  indicador_id: number;

  @ApiProperty({
    example: 'Waste',
    description: 'Nome do indicador, ou `Desconhecido` se não for encontrado.',
  })
  nome: string;

  @ApiProperty({ example: '%' })
  unidade: string;

  @ApiProperty({ example: 4 })
  real: number;

  @ApiProperty({ example: 4.2 })
  acumulado: number;

  @ApiProperty({
    type: Number,
    nullable: true,
    example: null,
    description:
      'Valor informado manualmente, quando existe e é numérico. Substitui o `real` no semáforo.',
  })
  override_valor: number | null;

  @ApiProperty({
    example: 4,
    description: 'O `override_valor`, quando existe, senão o `real`.',
  })
  valor_efetivo: number;

  @ApiProperty({
    example: 5,
    description:
      'Meta do período; se não houver meta específica, a meta padrão do indicador.',
  })
  meta: number;

  @ApiProperty({
    example: 'MES',
    description: 'DIA, MES, TRIMESTRE ou ANO. Na ausência de meta, `DIA`.',
  })
  tipo_periodo: string;

  @ApiProperty({ example: 'TELEMETRIA' })
  origem: string;

  @ApiProperty({
    enum: ['VERDE', 'AMARELO', 'VERMELHO'],
    example: 'AMARELO',
    description:
      'Para o OEE, quanto maior melhor; para os demais indicadores, quanto menor melhor.',
  })
  semaforo: Semaforo;
}

export class SnapshotDoDashboard {
  @ApiProperty({ example: 9389 })
  id: number;

  @ApiProperty({ example: 1 })
  planta_id: number;

  @ApiProperty({ example: '2026-12-31', description: 'Formato AAAA-MM-DD.' })
  periodo: string;

  @ApiProperty({ example: 11.59 })
  delay: number;

  @ApiProperty({ example: 14.73 })
  speed_loss: number;

  @ApiProperty({ example: 3.49 })
  waste: number;

  @ApiProperty({ example: 59.79 })
  oee: number;

  @ApiProperty({
    example: 'QUEDA',
    description:
      'Tendência gravada no snapshot (`tendencia` ou `trend`), ou `ESTAVEL`. Se o valor gravado não for texto, é calculada pela variação do OEE em relação ao snapshot anterior da lista.',
  })
  tendencia: string;

  @ApiProperty({ example: false })
  recalculado: boolean;

  @ApiProperty({
    type: () => [KpiDoSnapshot],
    description: 'Até 8 medições do dia do snapshot.',
  })
  kpis: KpiDoSnapshot[];
}

export class RespostaDashboard {
  @ApiProperty({ type: () => PlantaDoDashboard })
  planta: PlantaDoDashboard;

  @ApiProperty({
    example: 2,
    description: 'Tempo gasto para montar a resposta, em milissegundos.',
  })
  tempo_ms: number;

  @ApiProperty({
    example: 2,
    description: 'Consultas SQL executadas nesta requisição.',
  })
  consultas_sql: number;

  @ApiProperty({
    type: () => [SnapshotDoDashboard],
    description: 'Do mais recente para o mais antigo.',
  })
  snapshots: SnapshotDoDashboard[];
}
