import { Module } from '@nestjs/common';
import { OrgUnitService } from './org-unit.service';
import { OrgUnitController } from './org-unit.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [OrgUnitController],
  providers: [OrgUnitService],
  exports: [OrgUnitService],
})
export class OrgUnitModule {}
