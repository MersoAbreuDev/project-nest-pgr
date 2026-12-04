import {
  Global,
  MiddlewareConsumer,
  Module,
  NestModule,
  RequestMethod,
} from '@nestjs/common';
import { CAMINHO_CURINGA, RequisicaoMiddleware } from './requisicao.middleware';
import { Telemetria } from './telemetria';

@Global()
@Module({
  providers: [Telemetria, RequisicaoMiddleware],
  exports: [Telemetria],
})
export class ObservabilidadeModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply(RequisicaoMiddleware)
      .forRoutes({ path: CAMINHO_CURINGA, method: RequestMethod.ALL });
  }
}
