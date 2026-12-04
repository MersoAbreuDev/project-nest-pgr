import { ApiProperty } from '@nestjs/swagger';

export interface FiltrosPiaps {
  status?: string;
  top3?: boolean;
}

export interface PiapRow {
  id: string;
  planta_id: number;
  reuniao_id: string;
  autor_id: number | null;
  autor_nome: string | null;
  autor_cargo: string | null;
  problema: string;
  impacto: string;
  acao_imediata: string;
  top3: boolean;
  go_and_see: boolean;
  suporte_solicitado: boolean;
  status: string;
  criado_em: string;
}

export interface EscalonamentoDoPiapRow {
  id: string;
  piap_id: string;
  nivel_origem: string;
  nivel_destino: string;
  campo_escalonado_id: string | null;
  motivo: string;
  criado_em: string;
}

export interface ComentarioDoPiapRow {
  id: string;
  piap_id: string;
  autor: string;
  texto: string | null;
  criado_em: string;
}

export class AutorPiap {
  @ApiProperty({ example: 65 })
  id: number;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'Colaborador Simulado 065',
  })
  nome: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'Operador de Linha' })
  cargo: string | null;
}

export class EscalonamentoDoPiap {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'N4' })
  nivel_origem: string;

  @ApiProperty({ example: 'N5' })
  nivel_destino: string;

  @ApiProperty({
    type: Number,
    nullable: true,
    example: null,
    description:
      'Identificador do escalonamento anterior na cadeia, quando houver.',
  })
  campo_escalonado_id: number | null;

  @ApiProperty({
    example:
      'Subida N4->N5 do PIAP #1 por necessidade de recurso/decisão no nível superior.',
  })
  motivo: string;

  @ApiProperty({
    example: '2026-10-22 09:00:00',
    description: 'Formato AAAA-MM-DD HH:MM:SS. Vazio quando não informado.',
  })
  criado_em: string;
}

export class ComentarioDoPiap {
  @ApiProperty({ example: 12325 })
  id: number;

  @ApiProperty({
    example: 'Colaborador Simulado 002',
    description: 'Nome de quem comentou, ou "N/A" se não for encontrado.',
  })
  autor: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example:
      'Registro de acompanhamento #12325 referente a PIAP 1, com status operacional e próximo passo acordado.',
  })
  texto: string | null;

  @ApiProperty({
    example: '2026-12-01 12:30:00',
    description: 'Formato AAAA-MM-DD HH:MM:SS. Vazio quando não informado.',
  })
  criado_em: string;
}

export class PiapItem {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 5 })
  planta_id: number;

  @ApiProperty({ example: 2 })
  reuniao_id: number;

  @ApiProperty({
    type: () => AutorPiap,
    nullable: true,
    description: 'Quem registrou o PIAP, ou nulo se a pessoa não existir.',
  })
  criado_por: AutorPiap | null;

  @ApiProperty({
    example:
      'Desvio operacional #1 identificado na unidade 5 durante ritual N2',
  })
  problema: string;

  @ApiProperty({
    example: 'Impacto estimado de 5.3% em perda de ritmo/qualidade',
  })
  impacto: string;

  @ApiProperty({
    example:
      'Contenção imediata aplicada pela equipe de turno para anomalia #1',
  })
  acao_imediata: string;

  @ApiProperty({ example: false })
  top3: boolean;

  @ApiProperty({ example: false })
  go_and_see: boolean;

  @ApiProperty({ example: true })
  suporte_solicitado: boolean;

  @ApiProperty({
    example: 'ABERTO',
    description:
      'Situação do PIAP (ex.: ABERTO, EM_ANALISE, EM_TRATATIVA, CONCLUIDO).',
  })
  status: string;

  @ApiProperty({
    example: '2026-10-22 08:15:00',
    description: 'Formato AAAA-MM-DD HH:MM:SS. Vazio quando não informado.',
  })
  criado_em: string;

  @ApiProperty({
    type: () => [EscalonamentoDoPiap],
    description: 'Todos os escalonamentos do PIAP, por id crescente.',
  })
  escalonamentos: EscalonamentoDoPiap[];

  @ApiProperty({
    type: () => [ComentarioDoPiap],
    description: 'Os 5 comentários mais recentes do PIAP.',
  })
  comentarios: ComentarioDoPiap[];
}

export class ListagemPiaps {
  @ApiProperty({ example: 12, description: 'Quantidade de itens retornados.' })
  total: number;

  @ApiProperty({
    example: 4,
    description: 'Tempo gasto para montar a resposta, em milissegundos.',
  })
  tempo_ms: number;

  @ApiProperty({
    example: 3,
    description: 'Consultas SQL executadas nesta requisição.',
  })
  consultas_sql: number;

  @ApiProperty({ type: () => [PiapItem] })
  itens: PiapItem[];
}
