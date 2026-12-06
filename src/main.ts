import { NestFactory } from '@nestjs/core';
import pino from 'pino';
import { AppModule } from './app.module';
import { criarAdaptadorHttp } from './common/roteamento';
import {
  loadLogConfig,
  loadServerPort,
  loadTelemetriaConfig,
} from './config/app.config';
import { configurarDocumentacao } from './docs/documentacao';
import { destinoComOtel } from './observabilidade/destino-otel';
import { criarPino, LoggerJson } from './observabilidade/logger-json';
import { ligarTelemetria } from './observabilidade/sdk';

async function bootstrap() {
  const telemetriaLigada = ligarTelemetria(loadTelemetriaConfig());
  const saida = pino.destination(1);
  const destino = telemetriaLigada ? destinoComOtel(saida) : saida;

  const app = await NestFactory.create(AppModule, criarAdaptadorHttp(), {
    bufferLogs: true,
  });
  app.useLogger(new LoggerJson(criarPino(loadLogConfig().nivel, destino)));
  app.enableShutdownHooks();
  configurarDocumentacao(app);
  await app.listen(loadServerPort());
}
bootstrap();
