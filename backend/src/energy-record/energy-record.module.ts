import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { EnergyRecordService } from './energy-record.service';
import { EnergyRecordController } from './energy-record.controller';
import { AlertModule } from '../alert/alert.module';

@Module({
  imports: [PrismaModule, AlertModule],
  controllers: [EnergyRecordController],
  providers: [EnergyRecordService],
  exports: [EnergyRecordService],
})
export class EnergyRecordModule {}
