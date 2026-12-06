import { Controller, Get, Query, Req } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiInternalServerErrorResponse,
  ApiMethodNotAllowedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import {
  ErroMetodoNaoPermitidoDto,
  ErroPadraoDto,
  ErroSimplesDto,
} from '../common/docs/erro.dto';
import { DashboardService } from './dashboard.service';
import { RespostaDashboard } from './dashboard.types';

@ApiTags('Dashboard')
@Controller('api/dashboard')
export class DashboardController {
  constructor(private readonly service: DashboardService) {}

  @Get('{*plantaId}')
  @ApiOperation({
    summary: 'Dashboard de indicadores de uma planta',
    description:
      'Devolve os snapshots diários mais recentes da planta, do mais novo para o mais antigo, ' +
      'cada um com a tendência e até 8 medições do dia. Cada medição traz a meta e o semáforo ' +
      '(OEE: quanto maior melhor; Delay, Speed Loss e Waste: quanto menor melhor). ' +
      'Tudo é carregado em 2 consultas fixas, independentemente da quantidade de snapshots.',
  })
  @ApiParam({
    name: 'plantaId',
    type: String,
    example: '2',
    description: 'Identificador da planta, somente dígitos.',
  })
  @ApiQuery({
    name: 'dias',
    required: false,
    type: String,
    example: '5',
    description:
      'Quantidade de snapshots, de 1 a 30. Padrão 10. Valor fora dessa faixa ou que não seja um número inteiro é ignorado, sem erro.',
  })
  @ApiOkResponse({
    description: 'Dashboard da planta.',
    type: RespostaDashboard,
  })
  @ApiBadRequestResponse({
    description: '`plantaId` ausente ou com algo além de dígitos.',
    type: ErroSimplesDto,
  })
  @ApiNotFoundResponse({
    description: 'Planta não encontrada.',
    type: ErroSimplesDto,
  })
  @ApiMethodNotAllowedResponse({
    description: 'Somente GET é aceito.',
    type: ErroMetodoNaoPermitidoDto,
  })
  @ApiInternalServerErrorResponse({
    description:
      'Falha interna ou banco indisponível. A mensagem é amigável e não expõe detalhes internos.',
    type: ErroPadraoDto,
  })
  obter(
    @Req() requisicao: Request,
    @Query('dias') dias?: unknown,
  ): Promise<RespostaDashboard> {
    return this.service.obter(requisicao.path, dias);
  }
}
