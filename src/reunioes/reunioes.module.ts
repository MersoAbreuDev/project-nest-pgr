import { Module } from '@nestjs/common';
import { ReunioesController } from './reunioes.controller';
import { ReunioesRepository } from './reunioes.repository';
import { ReunioesService } from './reunioes.service';

@Module({
  controllers: [ReunioesController],
  providers: [ReunioesService, ReunioesRepository],
})
export class ReunioesModule {}
