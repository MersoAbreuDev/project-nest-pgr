import { ApiProperty } from '@nestjs/swagger';
import { NivelHierarquico } from '../escalonamentos/escalonamentos.types';
import { Turno } from './filtro-turno';

export interface FiltrosReunioes {
  plantaId?: number;
  nivel?: NivelHierarquico;
  turno?: Turno;
}

export interface ReuniaoRow {
  id: string;
  planta_id: number;
  planta_nome: string;
  nivel: string;
  data_reuniao: string;
  dia_semana: string;
  inicio: string;
  fim: string;
  status: string;
  campo_timer_segundos: number;
  resumo_texto: string;
  total_participantes: number;
  total_presentes: number;
  total_piaps: number;
  total_planos_abertos: number;
}

export class ReuniaoItem {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 2 })
  planta_id: number;

  @ApiProperty({
    example: 'Unidade Industrial Beta (PL-02)',
    description:
      'Nome e código da planta. Quando a planta não existe, vem `Unidade #<id>`.',
  })
  planta_nome: string;

  @ApiProperty({ example: 'N4', description: 'Nível hierárquico (N1 a N5).' })
  nivel: string;

  @ApiProperty({ example: '2026-02-13', description: 'Formato AAAA-MM-DD.' })
  data_reuniao: string;

  @ApiProperty({ example: 'sexta-feira' })
  dia_semana: string;

  @ApiProperty({
    example: '2026-02-13 15:00:00',
    description: 'Formato AAAA-MM-DD HH:MM:SS. Vazio se não houver.',
  })
  inicio: string;

  @ApiProperty({
    example: '2026-02-13 15:45:00',
    description: 'Formato AAAA-MM-DD HH:MM:SS. Vazio se não houver.',
  })
  fim: string;

  @ApiProperty({
    example: 'CONCLUIDA',
    description:
      'Situação da reunião (AGENDADA, EM_ANDAMENTO, CONCLUIDA ou CANCELADA).',
  })
  status: string;

  @ApiProperty({
    example: 953,
    description: 'Tempo cronometrado, em segundos.',
  })
  campo_timer_segundos: number;

  @ApiProperty({
    example:
      'Síntese da reunião N4 da unidade 2 em 2026-02-13 com revisão de KPIs e tratativas de rotina.',
  })
  resumo_texto: string;

  @ApiProperty({ example: 4 })
  total_participantes: number;

  @ApiProperty({
    example: 3,
    description: 'Participantes marcados como presentes.',
  })
  total_presentes: number;

  @ApiProperty({ example: 1 })
  total_piaps: number;

  @ApiProperty({
    example: 1,
    description:
      'Planos de ação não concluídos e não cancelados (status diferente de CONCLUIDO e CANCELADO).',
  })
  total_planos_abertos: number;
}

export class ListagemReunioes {
  @ApiProperty({ example: 12, description: 'Quantidade de itens retornados.' })
  total: number;

  @ApiProperty({
    example: 2,
    description: 'Tempo gasto para montar a resposta, em milissegundos.',
  })
  tempo_ms: number;

  @ApiProperty({
    example: 1,
    description: 'Consultas SQL executadas nesta requisição.',
  })
  consultas_sql: number;

  @ApiProperty({ type: () => [ReuniaoItem] })
  itens: ReuniaoItem[];
}
