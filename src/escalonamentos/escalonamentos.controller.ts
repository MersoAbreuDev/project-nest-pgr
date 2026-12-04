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
import { EscalonamentosService } from './escalonamentos.service';
import {
  ListagemEscalonamentos,
  NIVEIS_HIERARQUICOS,
} from './escalonamentos.types';

@ApiTags('Escalonamentos')
@Controller('api/escalonamentos')
export class EscalonamentosController {
  constructor(private readonly service: EscalonamentosService) {}

  @Get()
  @ApiOperation({
    summary: 'Lista a trilha de escalonamentos (N1 a N5)',
    description:
      'Devolve os eventos de subida hierárquica entre níveis, cada um com o escalonamento anterior da cadeia (`campo_escalonado_id`) e o resumo do PIAP associado. ' +
      'Ordenados por `id` crescente e limitados a 15 itens. ' +
      'Os dois filtros são opcionais, combináveis e tolerantes: espaços nas pontas são ignorados e minúsculas são aceitas (`n3` vale `N3`). ' +
      'A consulta é única no banco, sem N+1.',
  })
  @ApiQuery({
    name: 'nivelDestino',
    required: false,
    enum: NIVEIS_HIERARQUICOS,
    description: 'Filtra pelo nível para onde o problema subiu.',
  })
  @ApiQuery({
    name: 'nivelOrigem',
    required: false,
    enum: NIVEIS_HIERARQUICOS,
    description: 'Filtra pelo nível de onde o problema subiu.',
  })
  @ApiOkResponse({
    description: 'Lista de escalonamentos (pode ser vazia).',
    type: ListagemEscalonamentos,
  })
  @ApiBadRequestResponse({
    description:
      'Nível fora de N1 a N5, ou parâmetro repetido. A origem é validada antes do destino.',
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
    @Query('nivelOrigem') nivelOrigem?: unknown,
    @Query('nivelDestino') nivelDestino?: unknown,
  ): Promise<ListagemEscalonamentos> {
    return this.service.listar(nivelOrigem, nivelDestino);
  }
}
