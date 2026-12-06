import { Module } from '@nestjs/common';
import { ResumoReuniaoController } from './resumo-reuniao.controller';
import { ResumoReuniaoRepository } from './resumo-reuniao.repository';
import { ResumoReuniaoService } from './resumo-reuniao.service';

@Module({
  controllers: [ResumoReuniaoController],
  providers: [ResumoReuniaoService, ResumoReuniaoRepository],
})
export class ResumoReuniaoModule {}
