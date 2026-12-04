import { ApiProperty } from '@nestjs/swagger';

export const NIVEIS_HIERARQUICOS = ['N1', 'N2', 'N3', 'N4', 'N5'] as const;

export type NivelHierarquico = (typeof NIVEIS_HIERARQUICOS)[number];

export interface FiltrosEscalonamentos {
  nivelOrigem?: NivelHierarquico;
  nivelDestino?: NivelHierarquico;
}

export interface EscalonamentoRow {
  id: string;
  piap_id: string;
  nivel_origem: string;
  nivel_destino: string;
  campo_escalonado_id: string | null;
  motivo: string;
  criado_em: string | null;
  anterior_id: string | null;
  anterior_nivel_origem: string | null;
  anterior_nivel_destino: string | null;
  piap_encontrado_id: string | null;
  piap_problema: string | null;
  piap_status: string | null;
  piap_planta_id: number | null;
}

export class EscalonamentoAnterior {
  @ApiProperty({ example: 4 })
  id: number;

  @ApiProperty({ type: String, nullable: true, example: 'N3' })
  nivel_origem: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'N4' })
  nivel_destino: string | null;
}

export class PiapResumo {
  @ApiProperty({
    type: String,
    nullable: true,
    example:
      'Desvio operacional #4 identificado na unidade 8 durante ritual N3',
  })
  problema: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'EM_TRATATIVA',
    description: 'Situação do PIAP (ex.: ABERTO, EM_TRATATIVA, CONCLUIDO).',
  })
  status: string | null;

  @ApiProperty({ type: Number, nullable: true, example: 8 })
  planta_id: number | null;
}

export class EscalonamentoItem {
  @ApiProperty({ example: 5 })
  id: number;

  @ApiProperty({
    example: 4,
    description: 'PIAP que originou o escalonamento.',
  })
  piap_id: number;

  @ApiProperty({ enum: NIVEIS_HIERARQUICOS, example: 'N4' })
  nivel_origem: string;

  @ApiProperty({ enum: NIVEIS_HIERARQUICOS, example: 'N5' })
  nivel_destino: string;

  @ApiProperty({
    type: Number,
    nullable: true,
    example: 4,
    description:
      'Identificador do escalonamento anterior na cadeia de subida, quando houver.',
  })
  campo_escalonado_id: number | null;

  @ApiProperty({
    type: () => EscalonamentoAnterior,
    nullable: true,
    description:
      'Escalonamento anterior da cadeia, ou nulo se este for o primeiro.',
  })
  escalonamento_anterior: EscalonamentoAnterior | null;

  @ApiProperty({
    example:
      'Subida N4->N5 do PIAP #4 por necessidade de recurso/decisão no nível superior.',
  })
  motivo: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example: '2026-04-29 11:00:00',
    description: 'Formato AAAA-MM-DD HH:MM:SS.',
  })
  criado_em: string | null;

  @ApiProperty({
    type: () => PiapResumo,
    nullable: true,
    description: 'Resumo do PIAP associado, ou nulo se o PIAP não existir.',
  })
  piap_resumo: PiapResumo | null;
}

export class ListagemEscalonamentos {
  @ApiProperty({ example: 15, description: 'Quantidade de itens retornados.' })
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

  @ApiProperty({ type: () => [EscalonamentoItem] })
  itens: EscalonamentoItem[];
}
