import { ExpressAdapter } from '@nestjs/platform-express';
import express from 'express';

export function criarAdaptadorHttp(): ExpressAdapter {
  const servidor = express();
  servidor.enable('case sensitive routing');
  return new ExpressAdapter(servidor);
}
