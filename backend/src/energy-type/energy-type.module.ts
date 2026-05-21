import { Module } from '@nestjs/common';
import { EnergyTypeService } from './energy-type.service';
import { EnergyTypeController } from './energy-type.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [EnergyTypeController],
  providers: [EnergyTypeService],
  exports: [EnergyTypeService],
})
export class EnergyTypeModule {}
