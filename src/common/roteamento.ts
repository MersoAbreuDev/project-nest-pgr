import { ExpressAdapter } from '@nestjs/platform-express';
import express, { NextFunction, Request, Response } from 'express';
import { protegerEscapesInvalidos } from './texto/caminho-como-legado';

export function protegerCaminhoDaRequisicao(
  req: Pick<Request, 'url'>,
  _res: Pick<Response, never>,
  next: NextFunction,
): void {
  const inicioDaConsulta = req.url.indexOf('?');
  const fim = inicioDaConsulta === -1 ? req.url.length : inicioDaConsulta;
  req.url =
    protegerEscapesInvalidos(req.url.slice(0, fim)) + req.url.slice(fim);
  next();
}

export function criarAdaptadorHttp(): ExpressAdapter {
  const servidor = express();
  servidor.enable('case sensitive routing');
  servidor.disable('x-powered-by');
  servidor.use(protegerCaminhoDaRequisicao);
  return new ExpressAdapter(servidor);
}
