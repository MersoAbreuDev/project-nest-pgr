import { Module } from '@nestjs/common';
import { PiapsController } from './piaps.controller';
import { PiapsRepository } from './piaps.repository';
import { PiapsService } from './piaps.service';

@Module({
  controllers: [PiapsController],
  providers: [PiapsService, PiapsRepository],
})
export class PiapsModule {}
