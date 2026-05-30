import { Module } from '@nestjs/common';
import { InstrumentService } from './instrument.service';
import { InstrumentSimulatorService } from './instrument-simulator.service';
import { InstrumentController } from './instrument.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { AlertModule } from '../alert/alert.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [PrismaModule, AlertModule, AuthModule],
  controllers: [InstrumentController],
  providers: [InstrumentService, InstrumentSimulatorService],
  exports: [InstrumentService],
})
export class InstrumentModule {}
