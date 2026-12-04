import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { NIVEIS_HIERARQUICOS } from '../escalonamentos/escalonamentos.types';

export class ErroFiltroReuniaoDto {
  @ApiProperty({
    example: 'plantaId inválido',
    enum: ['plantaId inválido', 'nivel inválido'],
  })
  erro: string;

  @ApiPropertyOptional({
    example: 'abc',
    description: 'Presente no erro de `plantaId`: o valor como foi recebido.',
  })
  valor_recebido?: string;

  @ApiPropertyOptional({
    isArray: true,
    enum: NIVEIS_HIERARQUICOS,
    description: 'Presente no erro de `nivel`: os valores aceitos.',
  })
  valores_aceitos?: string[];
}
