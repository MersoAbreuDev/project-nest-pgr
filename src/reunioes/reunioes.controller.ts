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
} from '../common/docs/erro.dto';
import { NIVEIS_HIERARQUICOS } from '../escalonamentos/escalonamentos.types';
import { ReunioesService } from './reunioes.service';
import { ErroFiltroReuniaoDto } from './erro-filtro-reuniao.dto';
import { ListagemReunioes } from './reunioes.types';

@ApiTags('Reuniões')
@Controller('api/reunioes')
export class ReunioesController {
  constructor(private readonly service: ReunioesService) {}

  @Get()
  @ApiOperation({
    summary: 'Lista reuniões com presença, PIAPs e planos de ação',
    description:
      'Devolve as reuniões por `id` crescente, limitadas a 12 itens. ' +
      'Cada item traz o nome da planta, o total de participantes e presentes, o total de PIAPs e os planos de ação ainda abertos. ' +
      'Os três filtros são opcionais e combináveis. ' +
      'Tudo é carregado em uma única consulta, independentemente da quantidade de reuniões.',
  })
  @ApiQuery({
    name: 'turno',
    required: false,
    type: String,
    example: 'A',
    description:
      'Turno pelo horário de início: `A` ou `MANHA` (06h às 14h), `B` ou `TARDE` (14h às 22h), `C` ou `NOITE` (22h às 06h). ' +
      'Qualquer outro valor é ignorado, sem erro.',
  })
  @ApiQuery({
    name: 'nivel',
    required: false,
    enum: NIVEIS_HIERARQUICOS,
    description:
      'Nível hierárquico. Espaços nas pontas são ignorados e minúsculas são aceitas (`n3` vale `N3`).',
  })
  @ApiQuery({
    name: 'plantaId',
    required: false,
    type: String,
    example: '2',
    description:
      'Identificador da planta, somente dígitos. Espaços nas pontas são ignorados. Uma planta que não existe devolve lista vazia.',
  })
  @ApiOkResponse({
    description: 'Lista de reuniões (pode ser vazia).',
    type: ListagemReunioes,
  })
  @ApiBadRequestResponse({
    description:
      '`plantaId` com algo além de dígitos, ou `nivel` fora de N1 a N5. Parâmetro repetido também é rejeitado. O `plantaId` é validado antes do `nivel`.',
    type: ErroFiltroReuniaoDto,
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
    @Query('plantaId') plantaId?: unknown,
    @Query('nivel') nivel?: unknown,
    @Query('turno') turno?: unknown,
  ): Promise<ListagemReunioes> {
    return this.service.listar(plantaId, nivel, turno);
  }
}
