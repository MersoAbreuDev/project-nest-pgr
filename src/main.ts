import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { loadServerPort } from './config/app.config';
import { configurarDocumentacao } from './docs/documentacao';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  configurarDocumentacao(app);
  await app.listen(loadServerPort());
}
bootstrap();
