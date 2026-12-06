import { ExpressAdapter } from '@nestjs/platform-express';
import express from 'express';

export function criarAdaptadorHttp(): ExpressAdapter {
  const servidor = express();
  servidor.enable('case sensitive routing');
  servidor.disable('x-powered-by');
  return new ExpressAdapter(servidor);
}
