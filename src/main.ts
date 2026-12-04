import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { loadLogConfig, loadServerPort } from './config/app.config';
import { configurarDocumentacao } from './docs/documentacao';
import { criarPino, LoggerJson } from './observabilidade/logger-json';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useLogger(new LoggerJson(criarPino(loadLogConfig().nivel)));
  app.enableShutdownHooks();
  configurarDocumentacao(app);
  await app.listen(loadServerPort());
}
bootstrap();
