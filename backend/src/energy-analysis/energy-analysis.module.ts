import { Module } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EnergyAnalysisService } from './energy-analysis.service';
import { EnergyAnalysisController } from './energy-analysis.controller';

@Module({
  controllers: [EnergyAnalysisController],
  providers: [EnergyAnalysisService, PrismaService],
  exports: [EnergyAnalysisService],
})
export class EnergyAnalysisModule {}
