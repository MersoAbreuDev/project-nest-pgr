import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import {
  ApiInternalServerErrorResponse,
  ApiMethodNotAllowedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { ErroMetodoNaoPermitidoDto } from '../common/docs/erro.dto';
import { HealthErro, HealthOk } from './health.dto';
import { HealthResult, HealthService } from './health.service';

@ApiTags('Saúde')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  @ApiOperation({
    summary: 'Verifica se a API e o banco estão no ar',
    description:
      'Executa um `SELECT 1` no PostgreSQL. Responde 200 quando o banco responde e 500 quando está inacessível.',
  })
  @ApiOkResponse({ description: 'API e banco operacionais.', type: HealthOk })
  @ApiInternalServerErrorResponse({
    description: 'Banco de dados inacessível.',
    type: HealthErro,
  })
  @ApiMethodNotAllowedResponse({
    description: 'Somente GET é aceito.',
    type: ErroMetodoNaoPermitidoDto,
  })
  async check(
    @Res({ passthrough: true }) res: Response,
  ): Promise<HealthResult> {
    const result = await this.healthService.check();
    res.status(
      result.status === 'ok' ? HttpStatus.OK : HttpStatus.INTERNAL_SERVER_ERROR,
    );
    return result;
  }
}
