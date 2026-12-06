import { Controller, Get, Req } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiExcludeEndpoint,
  ApiInternalServerErrorResponse,
  ApiMethodNotAllowedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import {
  ErroMetodoNaoPermitidoDto,
  ErroPadraoDto,
  ErroSimplesDto,
} from '../common/docs/erro.dto';
import { ResumoReuniaoService } from './resumo-reuniao.service';
import { RespostaResumoReuniao } from './resumo-reuniao.types';

@ApiTags('Reuniões')
@Controller('api/reunioes')
export class ResumoReuniaoController {
  constructor(private readonly service: ResumoReuniaoService) {}

  @Get(':id/resumo')
  @ApiOperation({
    summary: 'Resumo completo de uma reunião',
    description:
      'Reúne em um único documento os dados da reunião e da planta, os participantes com presença, ' +
      'o tempo por pilar, os indicadores com semáforo, os planos de ação (com responsável e comentários), ' +
      'os PIAPs com seus escalonamentos e os comentários da reunião. ' +
      'Tudo é carregado em uma única consulta, independentemente do tamanho da reunião.',
  })
  @ApiParam({
    name: 'id',
    type: String,
    example: '5',
    description: 'Identificador da reunião, somente dígitos.',
  })
  @ApiOkResponse({
    description: 'Resumo da reunião.',
    type: RespostaResumoReuniao,
  })
  @ApiBadRequestResponse({
    description: '`id` ausente ou com algo além de dígitos.',
    type: ErroSimplesDto,
  })
  @ApiNotFoundResponse({
    description: 'Reunião não encontrada.',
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
  obter(@Req() requisicao: Request): Promise<RespostaResumoReuniao> {
    return this.service.obter(requisicao.path);
  }

  @Get('{*caminho}')
  @ApiExcludeEndpoint()
  obterPorCaminhoDoLegado(
    @Req() requisicao: Request,
  ): Promise<RespostaResumoReuniao> {
    return this.service.obter(requisicao.path);
  }
}
