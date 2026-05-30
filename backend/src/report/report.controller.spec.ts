import { Test, TestingModule } from '@nestjs/testing';
import { ReportController } from './report.controller';
import { ReportService } from './report.service';

describe('ReportController', () => {
  let controller: ReportController;
  let mockService: any;
  let mockResponse: any;

  beforeEach(async () => {
    mockService = {
      getMonthlyReport: jest.fn().mockResolvedValue({ period: '2026-05', totalTce: 0.1, byType: [], byOrg: [] }),
      getAnnualReport: jest.fn().mockResolvedValue({ period: '2026', totalTce: 1.5, monthlyTrend: [], byType: [] }),
      getBenchmark: jest.fn().mockResolvedValue([{ orgUnitName: 'Org A', totalTce: 1.0 }]),
      getCustomReport: jest.fn().mockResolvedValue([{ period: '2026-05', totalTce: 0.1 }]),
      exportReportToExcel: jest.fn().mockResolvedValue(Buffer.from('mock')),
    };

    mockResponse = {
      setHeader: jest.fn(),
      send: jest.fn(),
      json: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ReportController],
      providers: [{ provide: ReportService, useValue: mockService }],
    }).compile();

    controller = module.get<ReportController>(ReportController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getMonthlyReport', () => {
    it('should return JSON data by default', async () => {
      await controller.getMonthlyReport(mockResponse, 'org-1', '2026-05');
      expect(mockService.getMonthlyReport).toHaveBeenCalledWith('org-1', '2026-05', undefined);
      expect(mockResponse.json).toHaveBeenCalled();
    });

    it('should export Excel when format=excel', async () => {
      await controller.getMonthlyReport(mockResponse, 'org-1', '2026-05', 'excel');
      expect(mockService.exportReportToExcel).toHaveBeenCalled();
      expect(mockResponse.send).toHaveBeenCalled();
    });
  });

  describe('getAnnualReport', () => {
    it('should delegate to reportService.getAnnualReport', async () => {
      await controller.getAnnualReport(mockResponse, 'org-1', '2026');
      expect(mockService.getAnnualReport).toHaveBeenCalledWith('org-1', '2026', undefined);
      expect(mockResponse.json).toHaveBeenCalled();
    });
  });

  describe('getBenchmark', () => {
    it('should delegate to reportService.getBenchmark', async () => {
      await controller.getBenchmark(mockResponse, 'org-1', 'MONTHLY' as any, '2026-05');
      expect(mockService.getBenchmark).toHaveBeenCalledWith('org-1', '2026-05', 'MONTHLY', undefined);
    });
  });

  describe('getCustomReport', () => {
    it('should delegate to reportService.getCustomReport', async () => {
      await controller.getCustomReport(mockResponse, 'org-1', 'MONTHLY' as any, '2026-01', '2026-12', 'ELEC', 'true');
      expect(mockService.getCustomReport).toHaveBeenCalledWith({
        orgUnitId: 'org-1', periodType: 'MONTHLY', periodStart: '2026-01', periodEnd: '2026-12',
        energyTypeId: 'ELEC', includeChildren: true, orgScopeIds: undefined,
      });
    });
  });
});
