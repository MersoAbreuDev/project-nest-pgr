import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiInternalServerErrorResponse,
  ApiMethodNotAllowedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import {
  ErroMetodoNaoPermitidoDto,
  ErroPadraoDto,
  ErroSimplesDto,
} from '../common/docs/erro.dto';
import { PiapsService } from './piaps.service';
import { ListagemPiaps } from './piaps.types';

@ApiTags('PIAPs')
@Controller('api/piaps')
export class PiapsController {
  constructor(private readonly service: PiapsService) {}

  @Get()
  @ApiOperation({
    summary: 'Lista PIAPs com autor, escalonamentos e comentários',
    description:
      'Devolve os PIAPs (problemas registrados) por `id` crescente, limitados a 12 itens. ' +
      'Cada item traz o autor, todos os escalonamentos e os 5 comentários mais recentes com o nome de quem comentou. ' +
      'Os dois filtros são opcionais e combináveis. ' +
      'Tudo é carregado em 3 consultas fixas, independentemente da quantidade de PIAPs.',
  })
  @ApiQuery({
    name: 'top3',
    required: false,
    type: String,
    example: 'true',
    description:
      'Filtra os PIAPs marcados (ou não) como Top 3. Aceita `true`, `1` ou `sim` para marcados, e `false`, `0` ou `nao` para não marcados. ' +
      'Qualquer outro valor é ignorado, sem erro.',
  })
  @ApiQuery({
    name: 'status',
    required: false,
    type: String,
    example: 'ABERTO',
    description:
      'Situação do PIAP, por exemplo `ABERTO`, `EM_ANALISE`, `EM_TRATATIVA` ou `CONCLUIDO`. ' +
      'Espaços nas pontas são ignorados e minúsculas são aceitas. Só letras, números e `_` são permitidos. ' +
      'Um status que não existe devolve lista vazia.',
  })
  @ApiOkResponse({
    description: 'Lista de PIAPs (pode ser vazia).',
    type: ListagemPiaps,
  })
  @ApiBadRequestResponse({
    description:
      'Status com caracteres inválidos, ou parâmetro `status` repetido.',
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
  listar(
    @Query('status') status?: unknown,
    @Query('top3') top3?: unknown,
  ): Promise<ListagemPiaps> {
    return this.service.listar(status, top3);
  }
}
