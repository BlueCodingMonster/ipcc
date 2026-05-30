import { Test, TestingModule } from '@nestjs/testing';
import { InstrumentService } from './instrument.service';
import { PrismaService } from '../prisma/prisma.service';
import { AlertService } from '../alert/alert.service';
import { NotFoundException } from '@nestjs/common';

describe('InstrumentService', () => {
  let service: InstrumentService;
  let mockPrisma: any;
  let mockAlertService: any;

  const mockMeasurePoint = {
    id: 'mp-1',
    meterId: 'METER-001',
    orgUnitId: 'org-1',
    energyTypeId: 'et-1',
    collectCycle: 'MONTHLY',
    isActive: true,
    inputUnit: { toStandardFactor: 1.0, unitCode: 'kWh' },
    energyType: { tceFactorRef: 0.1229, standardUnit: 'kWh' },
    orgUnit: { id: 'org-1', name: 'Test Org' },
  };

  beforeEach(async () => {
    mockAlertService = {
      checkAlerts: jest.fn().mockResolvedValue(null),
    };

    mockPrisma = {
      measurePoint: {
        findFirst: jest.fn().mockResolvedValue(mockMeasurePoint),
        findMany: jest.fn().mockResolvedValue([mockMeasurePoint]),
        findUnique: jest.fn().mockResolvedValue(mockMeasurePoint),
      },
      energyRecord: {
        findUnique: jest.fn().mockResolvedValue(null),
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn().mockImplementation((args: any) => Promise.resolve({ id: 'er-1', ...args.data })),
        update: jest.fn().mockImplementation((args: any) => Promise.resolve({ id: args.where.id, ...args.data })),
        delete: jest.fn().mockResolvedValue({}),
      },
      energyStats: {
        deleteMany: jest.fn().mockResolvedValue({}),
        upsert: jest.fn().mockImplementation((args: any) => Promise.resolve({ id: 'es-1', ...args.data })),
        findMany: jest.fn().mockResolvedValue([]),
      },
      collectSourceMap: {
        findUnique: jest.fn().mockResolvedValue(null),
      },
      collectInboundLog: {
        create: jest.fn().mockImplementation((args: any) => Promise.resolve({ id: 'log-1', ...args.data })),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
      collectQualityStats: {
        findUnique: jest.fn().mockResolvedValue(null),
        upsert: jest.fn().mockImplementation((args: any) => Promise.resolve({ id: 'cqs-1', ...args.data })),
      },
      alertRule: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockImplementation((args: any) => Promise.resolve({ id: 'ar-1', ...args.data })),
      },
      alertRecord: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockImplementation((args: any) => Promise.resolve({ id: 'alert-1', ...args.data })),
        update: jest.fn().mockImplementation((args: any) => Promise.resolve({ id: args.where.id, ...args.data })),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InstrumentService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AlertService, useValue: mockAlertService },
      ],
    }).compile();

    service = module.get<InstrumentService>(InstrumentService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('submitReading', () => {
    it('should create a new energy record for a valid meter reading', async () => {
      const result = await service.submitReading(
        { meterId: 'METER-001', rawValue: 100, timestamp: '2026-05-01', remarks: 'test' },
        'user-1',
      );

      expect(mockPrisma.measurePoint.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({ where: { meterId: 'METER-001', isActive: true } }),
      );
      expect(mockPrisma.energyRecord.create).toHaveBeenCalled();
      expect(result).toBeDefined();
    });

    it('should throw NotFoundException for unknown meterId', async () => {
      mockPrisma.measurePoint.findFirst.mockResolvedValueOnce(null);

      await expect(
        service.submitReading({ meterId: 'UNKNOWN', rawValue: 100, timestamp: '2026-05-01' }, 'user-1'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should calculate value and tceValue correctly', async () => {
      await service.submitReading(
        { meterId: 'METER-001', rawValue: 200, timestamp: '2026-05-01' },
        'user-1',
      );

      const createCall = mockPrisma.energyRecord.create.mock.calls[0]?.[0];
      expect(createCall?.data?.value).toBe(200); // rawValue * toStandardFactor (1.0)
      expect(createCall?.data?.tceValue).toBeCloseTo(0.02458, 4); // (200 * 0.1229) / 1000
      expect(createCall?.data?.dataSource).toBe('AUTO');
      expect(createCall?.data?.status).toBe('CONFIRMED');
    });

    it('should update existing record if found', async () => {
      mockPrisma.energyRecord.findUnique.mockResolvedValueOnce({ id: 'er-1', isVoid: false });

      const result = await service.submitReading(
        { meterId: 'METER-001', rawValue: 150, timestamp: '2026-05-01' },
        'user-1',
      );

      expect(mockPrisma.energyRecord.update).toHaveBeenCalled();
      expect(result).toBeDefined();
    });
  });

  describe('getStatus', () => {
    it('should return collection status for measure points', async () => {
      mockPrisma.energyRecord.findFirst.mockResolvedValue({
        period: '2026-05',
        value: 100,
        createdAt: new Date(),
      });

      const result = await service.getStatus();
      expect(Array.isArray(result)).toBe(true);
      expect(result[0]).toHaveProperty('measurePointId');
      expect(result[0]).toHaveProperty('isOnline');
      expect(result[0].isOnline).toBe(true);
    });

    it('should mark offline for old readings', async () => {
      mockPrisma.energyRecord.findFirst.mockResolvedValue({
        period: '2024-01',
        value: 100,
        createdAt: new Date('2024-01-01'),
      });

      const result = await service.getStatus();
      expect(result[0].isOnline).toBe(false);
    });
  });

  describe('getReadings', () => {
    it('should query readings with filters', async () => {
      const result = await service.getReadings({ measurePointId: 'mp-1', limit: 10 });
      expect(mockPrisma.energyRecord.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ dataSource: 'AUTO' }) }),
      );
      expect(Array.isArray(result)).toBe(true);
    });
  });

  describe('getInboundLogs', () => {
    it('should query inbound logs with status and meterId filters and pagination', async () => {
      const mockLogs = [{ id: 'log-1', status: 'SUCCESS', externalMeterId: 'METER-001' }];
      mockPrisma.collectInboundLog.findMany.mockResolvedValueOnce(mockLogs);
      mockPrisma.collectInboundLog.count.mockResolvedValueOnce(1);

      const result = await service.getInboundLogs({ meterId: 'METER-001', status: 'SUCCESS', page: 1, limit: 10 });

      expect(mockPrisma.collectInboundLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: 'SUCCESS',
            externalMeterId: expect.objectContaining({ contains: 'METER-001', mode: 'insensitive' }),
          }),
          skip: 0,
          take: 10,
        }),
      );
      expect(mockPrisma.collectInboundLog.count).toHaveBeenCalled();
      expect(result.total).toBe(1);
      expect(result.data).toEqual(mockLogs);
    });
  });
});
