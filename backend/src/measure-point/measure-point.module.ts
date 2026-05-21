import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { MeasurePointService } from './measure-point.service';
import { MeasurePointController } from './measure-point.controller';

@Module({
  imports: [PrismaModule],
  controllers: [MeasurePointController],
  providers: [MeasurePointService],
  exports: [MeasurePointService],
})
export class MeasurePointModule {}
