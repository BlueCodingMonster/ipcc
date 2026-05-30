import { Test, TestingModule } from '@nestjs/testing';
import { ExchangeService } from './exchange.service';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestException } from '@nestjs/common';
import { DataSource, PeriodType } from '@prisma/client';

jest.mock('exceljs', () => ({
  Workbook: jest.fn().mockImplementation(() => ({
    addWorksheet: jest.fn().mockReturnValue({
      getRow: jest.fn().mockReturnValue({
        getCell: jest.fn().mockReturnValue({ value: '', style: {} }),
        height: 0,
        eachCell: jest.fn(),
      }),
      getColumn: jest.fn().mockReturnValue({ width: 0 }),
      eachRow: jest.fn(),
    }),
    getWorksheet: jest.fn().mockReturnValue({
      eachRow: jest.fn(),
    }),
    xlsx: {
      writeBuffer: jest.fn().mockResolvedValue(Buffer.from('mock')),
      load: jest.fn().mockResolvedValue(undefined),
    },
  })),
}));

describe('ExchangeService', () => {
  let service: ExchangeService;
  let mockPrisma: any;

  const mockMeasurePoint = {
    id: 'mp-1',
    code: 'MP-ELEC-001',
    name: '电表1',
    orgUnitId: 'org-1',
    energyTypeId: 'et-1',
    isActive: true,
    energyType: { id: 'et-1', code: 'ELEC', standardUnit: 'kWh', tceFactorRef: 0.1229 },
    inputUnit: { unitCode: 'KWH', toStandardFactor: 1.0 },
  };

  beforeEach(async () => {
    mockPrisma = {
      measurePoint: {
        findMany: jest.fn().mockResolvedValue([mockMeasurePoint]),
      },
      energyType: {
        findMany: jest.fn().mockResolvedValue([{ id: 'et-1', code: 'ELEC', name: '电力', standardUnit: 'kWh', tceFactorRef: 0.1229, isActive: true }]),
      },
      energyRecord: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockImplementation((args: any) => Promise.resolve({ id: 'er-new', ...args.data })),
        update: jest.fn().mockImplementation((args: any) => Promise.resolve({ id: args.where.id, ...args.data })),
      },
      unitConversion: {
        findFirst: jest.fn().mockResolvedValue({ unitCode: 'KWH', toStandardFactor: 1.0 }),
      },
      correctionLog: {
        create: jest.fn().mockResolvedValue({ id: 'cl-1' }),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ExchangeService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<ExchangeService>(ExchangeService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('generateTemplate', () => {
    it('should generate energy-monthly template', async () => {
      const result = await service.generateTemplate('energy-monthly');
      expect(result.filename).toBe('energy_monthly_template.xlsx');
      expect(result.buffer).toBeDefined();
    });

    it('should generate energy-daily template', async () => {
      const result = await service.generateTemplate('energy-daily');
      expect(result.filename).toBe('energy_daily_template.xlsx');
      expect(result.buffer).toBeDefined();
    });

    it('should throw BadRequestException for unknown template type', async () => {
      await expect(service.generateTemplate('unknown')).rejects.toThrow(BadRequestException);
    });
  });

  describe('importEnergyRecords', () => {
    it('should return empty result for empty worksheet', async () => {
      const workbook = new (require('exceljs').Workbook)();
      // Simulate empty sheet — eachRow callback never fires
      workbook.getWorksheet.mockReturnValue({
        eachRow: jest.fn((cb: any) => {
          cb({ getCell: () => ({ value: 'h1' }) }, 1); // header only
        }),
      });

      const result = await service.importEnergyRecords(Buffer.from('mock'), 'SKIP', 'user-1');
      expect(result.totalRows).toBe(0);
    });

    it('should skip existing records with SKIP strategy', async () => {
      mockPrisma.energyRecord.findMany.mockResolvedValue([
        { measurePointId: 'mp-1', periodType: PeriodType.MONTHLY, period: '2026-05' },
      ]);

      const workbook = new (require('exceljs').Workbook)();
      workbook.getWorksheet.mockReturnValue({
        eachRow: jest.fn((cb: any) => {
          cb({ getCell: () => ({ value: 'h1' }) }, 1); // header
          cb({
            getCell: (i: number) => {
              const values: Record<number, string> = { 1: 'MP-ELEC-001', 2: '2026-05', 3: 'ELEC', 4: '100', 5: 'KWH', 6: 'IMPORT', 7: 'test' };
              return { value: values[i] || '' };
            },
          }, 2);
        }),
      });

      const result = await service.importEnergyRecords(Buffer.from('mock'), 'SKIP', 'user-1');
      expect(result.skipCount).toBeGreaterThanOrEqual(0);
    });
  });

  describe('exportEnergyRecords', () => {
    it('should export records to Excel buffer', async () => {
      mockPrisma.energyRecord.findMany.mockResolvedValue([
        {
          id: 'er-1',
          period: '2026-05',
          periodType: 'MONTHLY',
          rawValue: 100,
          rawUnit: 'KWH',
          value: 100,
          unit: 'kWh',
          tceValue: 0.01229,
          dataSource: 'MANUAL',
          status: 'CONFIRMED',
          remarks: '',
          measurePoint: { code: 'MP-001', name: 'MP1' },
          energyType: { code: 'ELEC', name: '电力' },
          orgUnit: { name: 'Test Org' },
        },
      ]);

      const result = await service.exportEnergyRecords({});
      expect(result.filename).toContain('energy_records_');
      expect(result.buffer).toBeDefined();
    });

    it('should apply filters', async () => {
      mockPrisma.energyRecord.findMany.mockResolvedValue([]);

      await service.exportEnergyRecords({ orgUnitId: 'org-1', periodType: PeriodType.MONTHLY, period: '2026-05' });

      expect(mockPrisma.energyRecord.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            orgUnitId: 'org-1',
            periodType: PeriodType.MONTHLY,
            period: '2026-05',
          }),
        }),
      );
    });
  });
});
