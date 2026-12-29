import { Global, Module } from '@nestjs/common';
import { ClockService } from '../clock/clock.service';
import { PrismaService } from './prisma.service';

@Global()
@Module({
  providers: [PrismaService, ClockService],
  exports: [PrismaService, ClockService],
})
export class PrismaModule {}
