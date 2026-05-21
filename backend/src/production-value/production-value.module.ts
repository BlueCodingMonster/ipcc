import { Module } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ProductionValueService } from './production-value.service';
import { ProductionValueController } from './production-value.controller';

@Module({
  controllers: [ProductionValueController],
  providers: [ProductionValueService, PrismaService],
  exports: [ProductionValueService],
})
export class ProductionValueModule {}
