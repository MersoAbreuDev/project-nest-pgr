import { Controller, Get, Header, Query } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { renderizarPaginaStatus } from './pagina-status';
import { escolherJanela, StatusService } from './status.service';

export const CAMINHO_STATUS = 'status';

@ApiExcludeController()
@Controller(CAMINHO_STATUS)
export class StatusController {
  constructor(private readonly statusService: StatusService) {}

  @Get()
  @Header('Content-Type', 'text/html; charset=utf-8')
  @Header('Cache-Control', 'no-store')
  async pagina(@Query('janela') janela?: unknown): Promise<string> {
    const dados = await this.statusService.obter(escolherJanela(janela));
    return renderizarPaginaStatus(dados);
  }
}
