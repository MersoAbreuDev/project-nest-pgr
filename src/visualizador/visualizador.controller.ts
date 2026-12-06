import { Controller, Get, Header, Query, Req, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { renderizarVisualizador } from './pagina-visualizador';
import { CAMINHO_VISUALIZADOR, validarRota } from './rota-visualizavel';
import { VisualizadorService } from './visualizador.service';

export const MENSAGEM_ROTA_INVALIDA =
  'Informe uma rota da API que comece com /api ou /health, por exemplo /api/piaps.';
export const MENSAGEM_FALHA_NA_CONSULTA =
  'Não foi possível consultar a rota agora. Tente novamente em instantes.';

@ApiExcludeController()
@Controller(CAMINHO_VISUALIZADOR)
export class VisualizadorController {
  constructor(private readonly visualizador: VisualizadorService) {}

  @Get()
  @Header('Content-Type', 'text/html; charset=utf-8')
  @Header('Cache-Control', 'no-store')
  async pagina(
    @Query('rota') rota: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<string> {
    if (rota === undefined) {
      return renderizarVisualizador({ rota: '' });
    }

    const valida = validarRota(rota);
    if (valida === null) {
      res.status(400);
      return renderizarVisualizador({
        rota: typeof rota === 'string' ? rota : '',
        erro: MENSAGEM_ROTA_INVALIDA,
      });
    }

    try {
      const resultado = await this.visualizador.consultar(
        req.socket.localPort ?? 0,
        valida,
      );
      return renderizarVisualizador({ rota: valida, resultado });
    } catch {
      res.status(502);
      return renderizarVisualizador({
        rota: valida,
        erro: MENSAGEM_FALHA_NA_CONSULTA,
      });
    }
  }
}
