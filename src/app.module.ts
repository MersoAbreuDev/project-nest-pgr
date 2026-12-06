import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { DashboardModule } from './dashboard/dashboard.module';
import { DatabaseModule } from './database/database.module';
import { EscalonamentosModule } from './escalonamentos/escalonamentos.module';
import { HealthModule } from './health/health.module';
import { ObservabilidadeModule } from './observabilidade/observabilidade.module';
import { PiapsModule } from './piaps/piaps.module';
import { ResumoReuniaoModule } from './resumo-reuniao/resumo-reuniao.module';
import { ReunioesModule } from './reunioes/reunioes.module';
import { StatusModule } from './status/status.module';
import { VisualizadorModule } from './visualizador/visualizador.module';

@Module({
  imports: [
    ObservabilidadeModule,
    DatabaseModule,
    HealthModule,
    EscalonamentosModule,
    PiapsModule,
    ReunioesModule,
    DashboardModule,
    ResumoReuniaoModule,
    StatusModule,
    VisualizadorModule,
  ],
  providers: [{ provide: APP_FILTER, useClass: AllExceptionsFilter }],
})
export class AppModule {}
