import { Test, TestingModule } from '@nestjs/testing';
import { ReportService } from './report.service';
import { PrismaService } from '../prisma/prisma.service';
import { PeriodType, RecordStatus } from '@prisma/client';

jest.mock('exceljs', () => ({
  Workbook: jest.fn().mockImplementation(() => ({
    addWorksheet: jest.fn().mockReturnValue({
      addRow: jest.fn().mockReturnValue({
        eachCell: jest.fn(),
        getCell: jest.fn().mockReturnValue({ value: '', style: {} }),
      }),
      getRow: jest.fn().mockReturnValue({
        getCell: jest.fn().mockReturnValue({ value: '', style: {} }),
        height: 0,
        eachCell: jest.fn(),
      }),
    }),
    xlsx: {
      writeBuffer: jest.fn().mockResolvedValue(Buffer.from('mock')),
    },
  })),
}));

describe('ReportService', () => {
  let service: ReportService;
  let mockPrisma: any;

  const mockEnergyStats = [
    { orgUnitId: 'org-1', energyTypeId: 'et-1', periodType: 'MONTHLY', period: '2026-05', totalValue: 1000, totalTce: 0.1229, recordCount: 1 },
  ];

  beforeEach(async () => {
    mockPrisma = {
      orgUnit: {
        findMany: jest.fn().mockResolvedValue([{ id: 'org-1', parentId: null, name: 'Test Org' }]),
        findUnique: jest.fn().mockResolvedValue({ id: 'org-1', parentId: null }),
      },
      energyType: {
        findMany: jest.fn().mockResolvedValue([{ id: 'et-1', code: 'ELEC', name: '电力', standardUnit: 'kWh', isActive: true }]),
      },
      energyStats: {
        findMany: jest.fn().mockResolvedValue(mockEnergyStats),
      },
      productionValue: {
        findMany: jest.fn().mockResolvedValue([{ id: 'pv-1', orgUnitId: 'org-1', periodType: 'MONTHLY', period: '2026-05', value: 5000, status: RecordStatus.CONFIRMED }]),
      },
      energyTarget: {
        findMany: jest.fn().mockResolvedValue([{ id: 'target-1', orgUnitId: 'org-1', periodType: 'MONTHLY', period: '2026-05', targetTce: 0.1 }]),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReportService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<ReportService>(ReportService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getMonthlyReport', () => {
    it('should return monthly report with byType and byOrg breakdowns', async () => {
      const result = await service.getMonthlyReport('org-1', '2026-05');
      expect(result.period).toBe('2026-05');
      expect(result.totalTce).toBe(0.1229);
      expect(result.totalProductionValue).toBe(5000);
      expect(Array.isArray(result.byType)).toBe(true);
      expect(Array.isArray(result.byOrg)).toBe(true);
      expect(result.byOrg[0]).toHaveProperty('orgName', 'Test Org');
      expect(result.byOrg[0]).toHaveProperty('tce');
    });

    it('should calculate intensity correctly', async () => {
      const result = await service.getMonthlyReport('org-1', '2026-05');
      expect(result.intensity).toBeCloseTo(0.1229 / 5000, 6);
    });

    it('should handle zero production value', async () => {
      mockPrisma.productionValue.findMany.mockResolvedValueOnce([]);
      const result = await service.getMonthlyReport('org-1', '2026-05');
      expect(result.intensity).toBeNull();
    });
  });

  describe('getAnnualReport', () => {
    it('should return annual report with monthly trend', async () => {
      const result = await service.getAnnualReport('org-1', '2026');
      expect(result.period).toBe('2026');
      expect(Array.isArray(result.monthlyTrend)).toBe(true);
      expect(result.monthlyTrend).toHaveLength(12);
      expect(result.monthlyTrend[0].period).toBe('2026-01');
    });

    it('should calculate YoY change', async () => {
      mockPrisma.energyStats.findMany
        .mockResolvedValueOnce(mockEnergyStats) // current year
        .mockResolvedValueOnce([{ ...mockEnergyStats[0], totalTce: 1.0, period: '2025' }]) // last year
        .mockResolvedValueOnce([]) // production values
        .mockResolvedValueOnce(mockEnergyStats); // monthly

      const result = await service.getAnnualReport('org-1', '2026');
      expect(result.yoyChange).toBeDefined();
    });
  });

  describe('getBenchmark', () => {
    it('should return peer ranking sorted by intensity', async () => {
      mockPrisma.orgUnit.findMany
        .mockResolvedValueOnce([{ id: 'org-1', parentId: null }]) // descendant check
        .mockResolvedValueOnce([{ id: 'org-child-1', name: 'Child 1', isActive: true }, { id: 'org-child-2', name: 'Child 2', isActive: true }]) // peers
        .mockResolvedValueOnce([{ id: 'org-child-1', parentId: 'org-1' }]) // get descendants for child 1
        .mockResolvedValueOnce([{ id: 'org-child-2', parentId: 'org-1' }]); // get descendants for child 2

      const result = await service.getBenchmark('org-child-1', '2026-05', PeriodType.MONTHLY);
      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBeGreaterThan(0);
    });
  });

  describe('getCustomReport', () => {
    it('should return custom report with filters', async () => {
      const result = await service.getCustomReport({
        orgUnitId: 'org-1',
        periodType: PeriodType.MONTHLY,
        periodStart: '2026-01',
        periodEnd: '2026-12',
        energyTypeId: 'et-1',
        includeChildren: false,
      });

      expect(Array.isArray(result)).toBe(true);
      expect(mockPrisma.energyStats.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            periodType: PeriodType.MONTHLY,
            energyTypeId: 'et-1',
          }),
        }),
      );
    });

    it('should include children when requested', async () => {
      await service.getCustomReport({
        orgUnitId: 'org-1',
        periodType: PeriodType.YEARLY,
        periodStart: '2026',
        periodEnd: '2026',
        includeChildren: true,
      });

      const callArgs = mockPrisma.energyStats.findMany.mock.calls[0]?.[0];
      expect(callArgs?.where?.orgUnitId?.in).toContain('org-1');
    });
  });

  describe('exportReportToExcel', () => {
    it('should export monthly report to Excel buffer', async () => {
      const reportData = {
        period: '2026-05',
        totalTce: 0.1229,
        totalProductionValue: 5000,
        intensity: 0.00002458,
        byType: [{ energyTypeCode: 'ELEC', energyTypeName: '电力', currentTce: 0.1229, lastYearTce: 0.1, yoyChange: 22.9, unit: 'kWh' }],
      };
      const result = await service.exportReportToExcel(reportData, 'monthly');
      expect(result).toBeDefined();
    });

    it('should export annual report to Excel buffer', async () => {
      const reportData = {
        period: '2026',
        totalTce: 1.5,
        lastYearTce: 1.2,
        yoyChange: 25.0,
        intensity: 0.0003,
        monthlyTrend: [{ period: '2026-01', tce: 0.1229 }],
      };
      const result = await service.exportReportToExcel(reportData, 'annual');
      expect(result).toBeDefined();
    });

    it('should export benchmark to Excel buffer', async () => {
      const reportData = [
        { orgUnitName: 'Org A', totalTce: 1.0, totalProductionValue: 6000, intensity: 0.00016, targetCompletion: 80.0 },
      ];
      const result = await service.exportReportToExcel(reportData, 'benchmark');
      expect(result).toBeDefined();
    });

    it('should export custom report to Excel buffer', async () => {
      const reportData = [
        { period: '2026-05', orgUnitName: 'Org A', energyTypeName: '电力', totalValue: 1000, totalTce: 0.1229, recordCount: 1, unit: 'kWh' },
      ];
      const result = await service.exportReportToExcel(reportData, 'custom');
      expect(result).toBeDefined();
    });
  });
});
