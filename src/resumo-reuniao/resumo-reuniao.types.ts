import { ApiProperty } from '@nestjs/swagger';
import { Semaforo } from '../dashboard/semaforo';

export interface IndicadorRow {
  id: number;
  indicador_id: number;
  indicador_encontrado: boolean;
  nome: string;
  unidade: string;
  periodo: string;
  real: number;
  acumulado: number;
  override_valor: string | null;
  origem: string;
  limite_verde: number;
  limite_amarelo: number;
}

export interface ResumoRow {
  id: string;
  planta_id: number;
  planta: PlantaDaReuniao | null;
  nivel: string;
  data_reuniao: string;
  dia_semana: string;
  inicio: string;
  fim: string;
  status: string;
  campo_timer_segundos: number;
  resumo_texto: string;
  participantes: ParticipanteDaReuniao[];
  pilares: PilarDaReuniao[];
  indicadores: IndicadorRow[];
  planos_acao: PlanoAcaoDaReuniao[];
  piaps: PiapDaReuniao[];
  comentarios: ComentarioDaReuniao[];
}

export class PlantaDaReuniao {
  @ApiProperty({
    type: String,
    nullable: true,
    example: 'Unidade Industrial Teta',
  })
  nome: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'PL-08' })
  codigo: string | null;
}

export class DadosDaReuniao {
  @ApiProperty({ example: 5 })
  id: number;

  @ApiProperty({ example: 8 })
  planta_id: number;

  @ApiProperty({
    type: PlantaDaReuniao,
    nullable: true,
    description: '`null` quando a planta não existe.',
  })
  planta: PlantaDaReuniao | null;

  @ApiProperty({ example: 'N3' })
  nivel: string;

  @ApiProperty({ example: '2026-01-05', description: 'Formato AAAA-MM-DD.' })
  data_reuniao: string;

  @ApiProperty({ example: 'SEGUNDA' })
  dia_semana: string;

  @ApiProperty({
    example: '2026-01-05 06:00:00',
    description: 'Formato AAAA-MM-DD HH:MM:SS, ou vazio.',
  })
  inicio: string;

  @ApiProperty({ example: '2026-01-05 06:25:00' })
  fim: string;

  @ApiProperty({ example: 'CONCLUIDA' })
  status: string;

  @ApiProperty({ example: 900 })
  campo_timer_segundos: number;

  @ApiProperty({ example: 'Ritual N3 | Quórum 4/5 (80.0%)' })
  resumo_texto: string;
}

export class ParticipanteDaReuniao {
  @ApiProperty({ example: 17 })
  pessoa_id: number;

  @ApiProperty({
    example: 'Maria Souza',
    description: '`Desconhecido` se a pessoa não existir.',
  })
  nome: string;

  @ApiProperty({ type: String, nullable: true, example: 'maria@empresa.com' })
  email: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'Supervisora' })
  cargo: string | null;

  @ApiProperty({ example: true })
  presente: boolean;

  @ApiProperty({
    example: 'FACILITADOR',
    description: 'Padrão `PARTICIPANTE`.',
  })
  papel: string;
}

export class PilarDaReuniao {
  @ApiProperty({ example: 2 })
  pilar_id: number;

  @ApiProperty({ example: 'Qualidade', description: 'Padrão `Pilar`.' })
  descricao: string;

  @ApiProperty({ example: 2 })
  ordem: number;

  @ApiProperty({ example: 180 })
  timer_segundos: number;

  @ApiProperty({ example: 'Sem desvios relevantes.' })
  observacao: string;
}

export class IndicadorDaReuniao {
  @ApiProperty({ example: 953 })
  id: number;

  @ApiProperty({ example: 4 })
  indicador_id: number;

  @ApiProperty({ example: 'OEE', description: 'Padrão `KPI`.' })
  nome: string;

  @ApiProperty({ example: '%' })
  unidade: string;

  @ApiProperty({ example: '2026-01-05' })
  periodo: string;

  @ApiProperty({ example: 78.9 })
  real: number;

  @ApiProperty({ example: 80.1 })
  acumulado: number;

  @ApiProperty({
    type: Number,
    nullable: true,
    example: null,
    description:
      'Valor informado manualmente, quando existe e é numérico. Substitui o `real`.',
  })
  override_valor: number | null;

  @ApiProperty({
    example: 78.9,
    description: 'O `override_valor`, quando existe, senão o `real`.',
  })
  valor_efetivo: number;

  @ApiProperty({ example: 'TELEMETRIA' })
  origem: string;

  @ApiProperty({
    enum: ['VERDE', 'AMARELO', 'VERMELHO'],
    example: 'AMARELO',
    description:
      'Calculado com os limites verde e amarelo do indicador. Sem o indicador cadastrado, `VERDE`.',
  })
  semaforo: Semaforo;
}

export class DonoDoPlano {
  @ApiProperty({ example: 17 })
  id: number;

  @ApiProperty({ type: String, nullable: true, example: 'Maria Souza' })
  nome: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'Supervisora' })
  cargo: string | null;
}

export class ComentarioDoPlano {
  @ApiProperty({ type: String, nullable: true, example: 'Aguardando peça.' })
  texto: string | null;

  @ApiProperty({ example: '2026-01-06 09:30:00' })
  criado_em: string;
}

export class PlanoAcaoDaReuniao {
  @ApiProperty({ example: 301 })
  id: number;

  @ApiProperty({
    type: DonoDoPlano,
    nullable: true,
    description: '`null` quando o responsável não existe.',
  })
  dono: DonoDoPlano | null;

  @ApiProperty({ example: 'Trocar rolamento da esteira 3.' })
  descricao: string;

  @ApiProperty({ example: '2026-01-12' })
  prazo: string;

  @ApiProperty({ example: 'EM_ANDAMENTO' })
  status: string;

  @ApiProperty({ example: 'AMARELO' })
  semaforo: string;

  @ApiProperty({ example: false })
  concluido: boolean;

  @ApiProperty({ type: [ComentarioDoPlano] })
  comentarios: ComentarioDoPlano[];
}

export class EscalonamentoDaReuniao {
  @ApiProperty({ example: 41 })
  id: number;

  @ApiProperty({ example: 'N1' })
  nivel_origem: string;

  @ApiProperty({ example: 'N2' })
  nivel_destino: string;

  @ApiProperty({ type: Number, nullable: true, example: null })
  campo_escalonado_id: number | null;

  @ApiProperty({ example: 'Sem solução na linha.' })
  motivo: string;
}

export class PiapDaReuniao {
  @ApiProperty({ example: 88 })
  id: number;

  @ApiProperty({ example: 17 })
  criado_por_id: number;

  @ApiProperty({ type: String, nullable: true, example: 'Falha na seladora.' })
  problema: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'Perda de 2 h.' })
  impacto: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'Parada preventiva.' })
  acao_imediata: string | null;

  @ApiProperty({ example: true })
  top3: boolean;

  @ApiProperty({ example: false })
  go_and_see: boolean;

  @ApiProperty({ example: false })
  suporte_solicitado: boolean;

  @ApiProperty({ type: String, nullable: true, example: 'ABERTO' })
  status: string | null;

  @ApiProperty({ example: '2026-01-05 07:10:00' })
  criado_em: string;

  @ApiProperty({ type: [EscalonamentoDaReuniao] })
  escalonamentos: EscalonamentoDaReuniao[];
}

export class ComentarioDaReuniao {
  @ApiProperty({ example: 12 })
  id: number;

  @ApiProperty({ example: 'Maria Souza', description: 'Padrão `N/A`.' })
  autor: string;

  @ApiProperty({ type: String, nullable: true, example: 'Reunião objetiva.' })
  texto: string | null;

  @ApiProperty({ example: '2026-01-05 08:00:00' })
  criado_em: string;
}

export class RespostaResumoReuniao {
  @ApiProperty({ example: 4 })
  tempo_ms: number;

  @ApiProperty({ example: 1 })
  consultas_sql: number;

  @ApiProperty({ type: DadosDaReuniao })
  reuniao: DadosDaReuniao;

  @ApiProperty({
    example: 1020,
    description: 'Soma de `timer_segundos` de todos os pilares.',
  })
  tempo_total_pilares_segundos: number;

  @ApiProperty({ type: [ParticipanteDaReuniao] })
  participantes: ParticipanteDaReuniao[];

  @ApiProperty({ type: [PilarDaReuniao] })
  pilares: PilarDaReuniao[];

  @ApiProperty({ type: [IndicadorDaReuniao] })
  indicadores: IndicadorDaReuniao[];

  @ApiProperty({ type: [PlanoAcaoDaReuniao] })
  planos_acao: PlanoAcaoDaReuniao[];

  @ApiProperty({ type: [PiapDaReuniao] })
  piaps: PiapDaReuniao[];

  @ApiProperty({ type: [ComentarioDaReuniao] })
  comentarios: ComentarioDaReuniao[];
}
