import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { CompanyModule } from './company/company.module';
import { OrgUnitModule } from './org-unit/org-unit.module';
import { EnergyTypeModule } from './energy-type/energy-type.module';
import { MeasurePointModule } from './measure-point/measure-point.module';
import { EnergyRecordModule } from './energy-record/energy-record.module';
import { ProductionValueModule } from './production-value/production-value.module';
import { EnergyAnalysisModule } from './energy-analysis/energy-analysis.module';
import { AlertModule } from './alert/alert.module';
import { EnergyTargetModule } from './energy-target/energy-target.module';
import { UserModule } from './user/user.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    PrismaModule,
    AuthModule,
    CompanyModule,
    OrgUnitModule,
    EnergyTypeModule,
    MeasurePointModule,
    EnergyRecordModule,
    ProductionValueModule,
    EnergyAnalysisModule,
    AlertModule,
    EnergyTargetModule,
    UserModule,
  ],
})
export class AppModule {}
