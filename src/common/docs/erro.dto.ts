import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ErroSimplesDto {
  @ApiProperty({ example: 'nivelOrigem inválido' })
  erro: string;
}

export class ErroPadraoDto {
  @ApiProperty({ example: 'Erro interno' })
  erro: string;

  @ApiProperty({
    example:
      'Não foi possível processar sua solicitação. Tente novamente em instantes.',
  })
  detalhe: string;

  @ApiPropertyOptional({
    type: [String],
    example: ['plantaId deve ser numérico'],
  })
  mensagens?: string[];
}

export class ErroBancoIndisponivelDto {
  @ApiProperty({ example: 'Banco de dados indisponível' })
  erro: string;

  @ApiProperty({
    example:
      'Não foi possível acessar o banco de dados no momento. Tente novamente em instantes.',
  })
  detalhe: string;
}

export class ErroRotaNaoEncontradaDto {
  @ApiProperty({ example: 'Rota não encontrada' })
  erro: string;

  @ApiProperty({ example: '/api/rota-inexistente' })
  caminho: string;
}

export class ErroMetodoNaoPermitidoDto {
  @ApiProperty({ example: 'Método não permitido' })
  erro: string;

  @ApiProperty({ example: 'POST' })
  metodo_recebido: string;
}
