import { Test, TestingModule } from '@nestjs/testing';
import { AlertService } from './alert.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotFoundException } from '@nestjs/common';
import { AlertStatus, AlertLevel, PeriodType } from '@prisma/client';

describe('AlertService', () => {
  let service: AlertService;
  let mockPrisma: any;

  beforeEach(async () => {
    mockPrisma = {
      orgUnit: {
        findMany: jest.fn().mockResolvedValue([{ id: 'org-1', parentId: null }]),
      },
      alertRule: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'rule-1',
          orgUnitId: 'org-1',
          energyTypeId: 'et-1',
          thresholdIncrease: 3.0,
          thresholdDecrease: 0.2,
          isActive: true,
        }),
        findMany: jest.fn().mockResolvedValue([{ id: 'rule-1', thresholdIncrease: 3.0, thresholdDecrease: 0.2 }]),
        upsert: jest.fn().mockResolvedValue({ id: 'rule-1', thresholdIncrease: 3.0 }),
        update: jest.fn().mockImplementation((args: any) => Promise.resolve({ id: args.where.id, ...args.data })),
        delete: jest.fn().mockResolvedValue({}),
      },
      alertRecord: {
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn().mockResolvedValue({
          id: 'ar-1',
          ruleId: 'rule-1',
          orgUnitId: 'org-1',
          status: AlertStatus.OPEN,
        }),
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockImplementation((args: any) => Promise.resolve({ id: 'ar-new', ...args.data })),
        update: jest.fn().mockImplementation((args: any) => Promise.resolve({ id: args.where.id, ...args.data })),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      energyStats: {
        findMany: jest.fn().mockResolvedValue([{ totalValue: 100 }, { totalValue: 120 }, { totalValue: 110 }]),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AlertService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<AlertService>(AlertService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('upsertRule', () => {
    it('should create or replace an alert rule', async () => {
      const dto = { orgUnitId: 'org-1', energyTypeId: 'et-1', thresholdIncrease: 3.0, thresholdDecrease: 0.2 };
      const result = await service.upsertRule(dto as any, 'user-1');
      expect(mockPrisma.alertRule.upsert).toHaveBeenCalled();
      expect(result).toBeDefined();
    });
  });

  describe('findAllRules', () => {
    it('should return rules with includes', async () => {
      const result = await service.findAllRules({ orgUnitId: 'org-1' });
      expect(mockPrisma.alertRule.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { orgUnitId: 'org-1' } }),
      );
      expect(Array.isArray(result)).toBe(true);
    });
  });

  describe('removeRule', () => {
    it('should delete related records then remove rule', async () => {
      const result = await service.removeRule('rule-1');
      expect(mockPrisma.alertRecord.deleteMany).toHaveBeenCalledWith({ where: { ruleId: 'rule-1' } });
      expect(mockPrisma.alertRule.delete).toHaveBeenCalledWith({ where: { id: 'rule-1' } });
      expect(result.success).toBe(true);
    });

    it('should throw NotFoundException for non-existent rule', async () => {
      mockPrisma.alertRule.findUnique.mockResolvedValueOnce(null);
      await expect(service.removeRule('bad-id')).rejects.toThrow(NotFoundException);
    });
  });

  describe('findAllRecords', () => {
    it('should query records with filters', async () => {
      const result = await service.findAllRecords({ orgUnitId: 'org-1', status: AlertStatus.OPEN });
      expect(mockPrisma.alertRecord.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ orgUnitId: 'org-1', status: AlertStatus.OPEN }) }),
      );
      expect(Array.isArray(result)).toBe(true);
    });
  });

  describe('handleRecord', () => {
    it('should update record status to CLOSED', async () => {
      const result = await service.handleRecord('ar-1', { status: AlertStatus.CLOSED, handleNote: 'done' }, 'user-1');
      expect(mockPrisma.alertRecord.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ status: AlertStatus.CLOSED, handledBy: 'user-1' }) }),
      );
    });
  });

  describe('checkAlerts', () => {
    it('should create CRITICAL alert when value exceeds threshold', async () => {
      // history average = (100+120+110)/3 = 110, threshold = 3.0 → trigger at > 330
      await service.checkAlerts('org-1', 'et-1', PeriodType.MONTHLY, '2026-05', 500);

      expect(mockPrisma.alertRecord.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ level: AlertLevel.CRITICAL }) }),
      );
    });

    it('should create WARNING alert when value below decrease threshold', async () => {
      // history average = 110, threshold = 0.2 → trigger at < 22
      await service.checkAlerts('org-1', 'et-1', PeriodType.MONTHLY, '2026-05', 10);

      expect(mockPrisma.alertRecord.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ level: AlertLevel.WARNING }) }),
      );
    });

    it('should not trigger alert when value is within thresholds', async () => {
      mockPrisma.alertRecord.create.mockClear();
      await service.checkAlerts('org-1', 'et-1', PeriodType.MONTHLY, '2026-05', 200);
      // 200 is between 22 (0.2*110) and 330 (3.0*110) — no alert
      expect(mockPrisma.alertRecord.create).not.toHaveBeenCalled();
    });

    it('should skip if no rule exists', async () => {
      mockPrisma.alertRule.findUnique.mockResolvedValueOnce(null);
      await service.checkAlerts('org-1', 'et-1', PeriodType.MONTHLY, '2026-05', 500);
      expect(mockPrisma.alertRecord.create).not.toHaveBeenCalled();
    });
  });
});
