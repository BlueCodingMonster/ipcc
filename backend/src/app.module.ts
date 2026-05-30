import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { CacheModule } from '@nestjs/cache-manager';
import { redisStore } from 'cache-manager-ioredis-yet';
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
import { ExchangeModule } from './exchange/exchange.module';
import { ReportModule } from './report/report.module';
import { EquipmentModule } from './equipment/equipment.module';
import { InstrumentModule } from './instrument/instrument.module';
import { AuditModule } from './audit/audit.module';
import { CarbonModule } from './carbon/carbon.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    CacheModule.registerAsync({
      isGlobal: true,
      useFactory: async (config: ConfigService) => ({
        store: redisStore,
        host: config.get('REDIS_HOST', 'localhost'),
        port: config.get('REDIS_PORT', 6379),
        ttl: 300_000, // 5 minutes default
      }),
      inject: [ConfigService],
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
    ExchangeModule,
    ReportModule,
    EquipmentModule,
    InstrumentModule,
    AuditModule,
    CarbonModule,
  ],
})
export class AppModule {}
