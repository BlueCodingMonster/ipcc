import { Test, TestingModule } from '@nestjs/testing';
import { EnergyRecordService } from './energy-record.service';
import { PrismaService } from '../prisma/prisma.service';
import { AlertService } from '../alert/alert.service';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { RecordStatus, CorrectionAction } from '@prisma/client';

describe('EnergyRecordService', () => {
  let service: EnergyRecordService;
  let mockPrisma: any;
  let mockAlertService: any;

  const mockMeasurePoint = {
    id: 'mp-1',
    orgUnitId: 'org-1',
    energyTypeId: 'et-1',
    isActive: true,
    dataSource: 'MANUAL',
    inputUnit: { toStandardFactor: 1.0, unitCode: 'kWh' },
    energyType: { tceFactorRef: 0.1229, standardUnit: 'kWh' },
  };

  beforeEach(async () => {
    mockAlertService = {
      checkAlerts: jest.fn().mockResolvedValue(undefined),
    };

    mockPrisma = {
      orgUnit: {
        findMany: jest.fn().mockResolvedValue([{ id: 'org-1', parentId: null }]),
      },
      measurePoint: {
        findUnique: jest.fn().mockResolvedValue(mockMeasurePoint),
      },
      energyRecord: {
        findMany: jest.fn().mockResolvedValue([{ id: 'er-1', value: 100, tceValue: 0.01229, isVoid: false, status: RecordStatus.PENDING }]),
        findFirst: jest.fn().mockResolvedValue({ id: 'er-1', value: 100, tceValue: 0.01229, isVoid: false, status: RecordStatus.PENDING, measurePoint: mockMeasurePoint }),
        findUnique: jest.fn().mockResolvedValue({
          id: 'er-1',
          orgUnitId: 'org-1',
          energyTypeId: 'et-1',
          periodType: 'MONTHLY',
          period: '2026-05',
          rawValue: 100,
          value: 100,
          tceValue: 0.01229,
          status: RecordStatus.PENDING,
          isVoid: false,
          dataSource: 'MANUAL',
          createdBy: 'user-1',
          measurePoint: mockMeasurePoint,
        }),
        create: jest.fn().mockImplementation((args: any) => Promise.resolve({ id: 'er-new', ...args.data })),
        update: jest.fn().mockImplementation((args: any) => Promise.resolve({ id: args.where.id, ...args.data })),
        delete: jest.fn().mockResolvedValue({}),
      },
      correctionLog: {
        create: jest.fn().mockResolvedValue({ id: 'cl-1' }),
      },
      energyStats: {
        upsert: jest.fn().mockResolvedValue({}),
        deleteMany: jest.fn().mockResolvedValue({}),
        findMany: jest.fn().mockResolvedValue([{ totalValue: 100, totalTce: 0.01229 }]),
      },
      $transaction: jest.fn().mockImplementation(async (fn: any) => fn({
        correctionLog: { create: jest.fn().mockResolvedValue({ id: 'cl-1' }) },
        energyRecord: {
          update: jest.fn().mockImplementation((args: any) => Promise.resolve({ id: args.where.id, ...args.data })),
        },
      })),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EnergyRecordService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AlertService, useValue: mockAlertService },
      ],
    }).compile();

    service = module.get<EnergyRecordService>(EnergyRecordService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('should query with filters', async () => {
      const result = await service.findAll({ orgUnitId: 'org-1', periodType: 'MONTHLY' as any });
      expect(mockPrisma.energyRecord.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ orgUnitId: 'org-1', periodType: 'MONTHLY', isVoid: false }) }),
      );
      expect(Array.isArray(result)).toBe(true);
    });

    it('should query without filters', async () => {
      await service.findAll({});
      expect(mockPrisma.energyRecord.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { isVoid: false } }),
      );
    });
  });

  describe('findOne', () => {
    it('should return a record with includes', async () => {
      const result = await service.findOne('er-1');
      expect(result).toBeDefined();
      expect(mockPrisma.energyRecord.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'er-1', isVoid: false } }),
      );
    });

    it('should throw NotFoundException for non-existent id', async () => {
      mockPrisma.energyRecord.findFirst.mockResolvedValueOnce(null);
      await expect(service.findOne('bad-id')).rejects.toThrow(NotFoundException);
    });
  });

  describe('create', () => {
    const dto = { measurePointId: 'mp-1', periodType: 'MONTHLY' as any, period: '2026-05', rawValue: 100 };

    it('should create an energy record', async () => {
      mockPrisma.energyRecord.findUnique.mockResolvedValueOnce(null); // no existing record
      const result = await service.create(dto, 'user-1');
      expect(mockPrisma.energyRecord.create).toHaveBeenCalled();
      expect(result).toBeDefined();
    });

    it('should throw BadRequestException for non-existent measure point', async () => {
      mockPrisma.measurePoint.findUnique.mockResolvedValueOnce(null);
      await expect(service.create(dto, 'user-1')).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for inactive measure point', async () => {
      mockPrisma.measurePoint.findUnique.mockResolvedValueOnce({ ...mockMeasurePoint, isActive: false });
      await expect(service.create(dto, 'user-1')).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for duplicate record', async () => {
      mockPrisma.energyRecord.findUnique.mockResolvedValueOnce({ id: 'existing', isVoid: false });
      await expect(service.create(dto, 'user-1')).rejects.toThrow(BadRequestException);
    });

    it('should overwrite voided record', async () => {
      mockPrisma.energyRecord.findUnique.mockResolvedValueOnce({ id: 'old-voided', isVoid: true });
      await service.create(dto, 'user-1');
      expect(mockPrisma.energyRecord.delete).toHaveBeenCalledWith({ where: { id: 'old-voided' } });
      expect(mockPrisma.energyRecord.create).toHaveBeenCalled();
    });
  });

  describe('correct', () => {
    it('should create correction log and update record', async () => {
      const result = await service.correct('er-1', { rawValue: 150, reason: 'typo' }, 'user-1');
      expect(result).toBeDefined();
    });

    it('should throw NotFoundException for non-existent or voided record', async () => {
      mockPrisma.energyRecord.findUnique.mockResolvedValueOnce(null);
      await expect(service.correct('bad-id', { rawValue: 150, reason: 'x' }, 'user-1')).rejects.toThrow(NotFoundException);
    });
  });

  describe('audit', () => {
    it('should update record status to CONFIRMED', async () => {
      await service.audit('er-1', { status: RecordStatus.CONFIRMED, remarks: 'ok' }, 'user-1');
      expect(mockPrisma.energyRecord.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ status: RecordStatus.CONFIRMED }) }),
      );
    });

    it('should throw NotFoundException for non-existent record', async () => {
      mockPrisma.energyRecord.findUnique.mockResolvedValueOnce(null);
      await expect(service.audit('bad-id', { status: RecordStatus.CONFIRMED }, 'user-1')).rejects.toThrow(NotFoundException);
    });
  });

  describe('voidRecord', () => {
    it('should void a record and create correction log', async () => {
      const result = await service.voidRecord('er-1', 'bad data', 'user-1');
      expect(result.success).toBe(true);
    });

    it('should throw NotFoundException for non-existent record', async () => {
      mockPrisma.energyRecord.findUnique.mockResolvedValueOnce(null);
      await expect(service.voidRecord('bad-id', 'reason', 'user-1')).rejects.toThrow(NotFoundException);
    });
  });
});
