import { Injectable, OnApplicationShutdown } from '@nestjs/common';
import { desligarTelemetria } from './sdk';

@Injectable()
export class DesligamentoTelemetria implements OnApplicationShutdown {
  async onApplicationShutdown(): Promise<void> {
    await desligarTelemetria();
  }
}
