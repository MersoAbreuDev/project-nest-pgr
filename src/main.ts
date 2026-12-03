import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { loadServerPort } from './config/app.config';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // Fecha o pool do pg de forma limpa em SIGINT/SIGTERM.
  app.enableShutdownHooks();
  await app.listen(loadServerPort());
}
bootstrap();
