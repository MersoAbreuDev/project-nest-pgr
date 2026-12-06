import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import {
  ContextoRequisicao,
  criarContexto,
  executarComContexto,
} from './contexto-requisicao';
import { HistoricoStatus } from '../status/historico-status';
import { resolverRequestId } from './request-id';
import { RequisicaoRastreada, Telemetria } from './telemetria';

export const CABECALHO_REQUEST_ID = 'x-request-id';
export const ROTA_DESCONHECIDA = 'desconhecida';
export const ROTA_HEALTH = '/health';
export const PAGINAS_FORA_DO_HISTORICO = new Set(['/status', '/visualizar']);
export const CAMINHO_CURINGA = '{*caminho}';

function rotaDa(req: Request): string {
  const rota = req.route?.path as string | undefined;
  return rota === undefined || rota === `/${CAMINHO_CURINGA}`
    ? ROTA_DESCONHECIDA
    : rota;
}

@Injectable()
export class RequisicaoMiddleware implements NestMiddleware {
  private readonly logger = new Logger('Http');

  constructor(
    private readonly telemetria: Telemetria,
    private readonly historico: HistoricoStatus,
  ) {}

  use(req: Request, res: Response, next: NextFunction): void {
    const requestId = resolverRequestId(req.headers[CABECALHO_REQUEST_ID]);
    const contexto = criarContexto(requestId);
    const rastreio = this.telemetria.iniciarRequisicao(
      req.method,
      req.path,
      req.headers,
    );
    const inicio = performance.now();

    res.setHeader(CABECALHO_REQUEST_ID, requestId);
    res.on('finish', () => {
      const duracaoMs = performance.now() - inicio;
      rastreio.executar(() =>
        executarComContexto(contexto, () =>
          this.concluir(req, res, contexto, duracaoMs, rastreio),
        ),
      );
    });

    rastreio.executar(() => executarComContexto(contexto, () => next()));
  }

  private concluir(
    req: Request,
    res: Response,
    contexto: ContextoRequisicao,
    duracaoMs: number,
    rastreio: RequisicaoRastreada,
  ): void {
    const rota = rotaDa(req);

    this.telemetria.registrarRequisicao({
      metodo: req.method,
      rota,
      status: res.statusCode,
      duracaoMs,
      consultas: contexto.consultas,
    });

    if (!PAGINAS_FORA_DO_HISTORICO.has(rota)) {
      this.historico.registrar({ status: res.statusCode, duracaoMs });
    }

    const sondaSaudavel = rota === ROTA_HEALTH && res.statusCode < 400;
    const escrever = sondaSaudavel ? 'debug' : 'log';

    this.logger[escrever]({
      msg: 'requisicao concluida',
      metodo: req.method,
      rota,
      caminho: req.path,
      status: res.statusCode,
      duracao_ms: Math.round(duracaoMs),
      consultas_sql: contexto.consultas,
      tempo_banco_ms: Math.round(contexto.tempoBancoMs),
    });

    rastreio.concluir(rota, res.statusCode);
  }
}
