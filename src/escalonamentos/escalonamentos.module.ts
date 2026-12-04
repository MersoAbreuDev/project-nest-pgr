import { Module } from '@nestjs/common';
import { EscalonamentosController } from './escalonamentos.controller';
import { EscalonamentosRepository } from './escalonamentos.repository';
import { EscalonamentosService } from './escalonamentos.service';

@Module({
  controllers: [EscalonamentosController],
  providers: [EscalonamentosService, EscalonamentosRepository],
})
export class EscalonamentosModule {}
