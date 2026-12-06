import {
  Global,
  MiddlewareConsumer,
  Module,
  NestModule,
  RequestMethod,
} from '@nestjs/common';
import { HistoricoStatus } from '../status/historico-status';
import { DesligamentoTelemetria } from './desligamento-telemetria';
import { CAMINHO_CURINGA, RequisicaoMiddleware } from './requisicao.middleware';
import { Telemetria } from './telemetria';

@Global()
@Module({
  providers: [
    Telemetria,
    HistoricoStatus,
    RequisicaoMiddleware,
    DesligamentoTelemetria,
  ],
  exports: [Telemetria, HistoricoStatus],
})
export class ObservabilidadeModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply(RequisicaoMiddleware)
      .forRoutes({ path: CAMINHO_CURINGA, method: RequestMethod.ALL });
  }
}
