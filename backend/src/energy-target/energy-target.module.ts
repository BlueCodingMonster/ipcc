import { Module } from '@nestjs/common';
import { EnergyTargetController } from './energy-target.controller';
import { EnergyTargetService } from './energy-target.service';

@Module({
  controllers: [EnergyTargetController],
  providers: [EnergyTargetService]
})
export class EnergyTargetModule {}
