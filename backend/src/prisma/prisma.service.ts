import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

@Injectable()
export class PrismaService implements OnModuleInit, OnModuleDestroy {
  private readonly _prisma: PrismaClient;
  private readonly pool: Pool;

  constructor(private readonly config: ConfigService) {
    this.pool = new Pool({ connectionString: config.get<string>('DATABASE_URL') });
    const adapter = new PrismaPg(this.pool);
    this._prisma = new PrismaClient({ adapter } as any);
  }

  get company() { return this._prisma.company; }
  get orgUnit() { return this._prisma.orgUnit; }
  get measurePoint() { return this._prisma.measurePoint; }
  get equipment() { return this._prisma.equipment; }
  get energyType() { return this._prisma.energyType; }
  get unitConversion() { return this._prisma.unitConversion; }
  get energyRecord() { return this._prisma.energyRecord; }
  get correctionLog() { return this._prisma.correctionLog; }
  get energyStats() { return this._prisma.energyStats; }
  get energyTarget() { return this._prisma.energyTarget; }
  get productionValue() { return this._prisma.productionValue; }
  get alertRule() { return this._prisma.alertRule; }
  get alertRecord() { return this._prisma.alertRecord; }
  get user() { return this._prisma.user; }
  get userRole() { return this._prisma.userRole; }
  get auditLog() { return this._prisma.auditLog; }
  get carbonFactor() { return this._prisma.carbonFactor; }
  get collectSource() { return this._prisma.collectSource; }
  get collectCredential() { return this._prisma.collectCredential; }
  get collectSourceMap() { return this._prisma.collectSourceMap; }
  get collectInboundLog() { return this._prisma.collectInboundLog; }
  get collectQualityStats() { return this._prisma.collectQualityStats; }
  get $transaction() { return this._prisma.$transaction.bind(this._prisma); }

  async onModuleInit() { await (this._prisma as any)['$connect'](); }
  async onModuleDestroy() { await (this._prisma as any)['$disconnect'](); await this.pool.end(); }
}
