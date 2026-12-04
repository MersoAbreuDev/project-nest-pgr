import { ApiProperty } from '@nestjs/swagger';

export class HealthOk {
  @ApiProperty({ enum: ['ok'], example: 'ok' })
  status: 'ok';

  @ApiProperty({ example: 'cr-digital-legado' })
  servico: string;

  @ApiProperty({ enum: ['postgres'], example: 'postgres' })
  banco: 'postgres';

  @ApiProperty({
    description: 'Momento da última verificação, em ISO 8601 (UTC).',
    example: '2026-12-04T00:47:56.209Z',
  })
  ultimaRequisicaoEm: string;

  @ApiProperty({
    description:
      'Total de consultas SQL executadas pelo processo desde o início.',
    example: 42,
  })
  consultasAcumuladas: number;
}

export class HealthErro {
  @ApiProperty({ enum: ['erro'], example: 'erro' })
  status: 'erro';

  @ApiProperty({ example: 'cr-digital-legado' })
  servico: string;

  @ApiProperty({ enum: ['offline'], example: 'offline' })
  banco: 'offline';

  @ApiProperty({
    description: 'Motivo da falha (mensagem ou código do erro).',
    example: 'ECONNREFUSED',
  })
  detalhe: string;
}
