import { Test, TestingModule } from '@nestjs/testing';
import { EnergyAnalysisController } from './energy-analysis.controller';
import { EnergyAnalysisService } from './energy-analysis.service';

describe('EnergyAnalysisController', () => {
  let controller: EnergyAnalysisController;
  let mockService: any;

  beforeEach(async () => {
    mockService = {
      getOverviewMetrics: jest.fn().mockResolvedValue({ totalTce: 10, trend: 'up' }),
      getTrendData: jest.fn().mockResolvedValue([{ period: '2026-01', value: 100 }]),
      getStructureData: jest.fn().mockResolvedValue([{ energyType: '电力', ratio: 0.6 }]),
      getRankingData: jest.fn().mockResolvedValue([{ orgName: 'Org A', tce: 5 }]),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [EnergyAnalysisController],
      providers: [{ provide: EnergyAnalysisService, useValue: mockService }],
    }).compile();

    controller = module.get<EnergyAnalysisController>(EnergyAnalysisController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getOverview', () => {
    it('should delegate to analysisService.getOverviewMetrics', async () => {
      await controller.getOverview('org-1', 'MONTHLY' as any, '2026-05');
      expect(mockService.getOverviewMetrics).toHaveBeenCalledWith('org-1', 'MONTHLY', '2026-05', undefined);
    });
  });

  describe('getTrend', () => {
    it('should delegate to analysisService.getTrendData', async () => {
      await controller.getTrend('org-1', 'MONTHLY' as any, '2026-05');
      expect(mockService.getTrendData).toHaveBeenCalledWith('org-1', 'MONTHLY', '2026-05', undefined);
    });
  });

  describe('getStructure', () => {
    it('should delegate to analysisService.getStructureData', async () => {
      await controller.getStructure('org-1', 'MONTHLY' as any, '2026-05');
      expect(mockService.getStructureData).toHaveBeenCalledWith('org-1', 'MONTHLY', '2026-05', undefined);
    });
  });

  describe('getRanking', () => {
    it('should delegate to analysisService.getRankingData', async () => {
      await controller.getRanking('org-1', 'MONTHLY' as any, '2026-05');
      expect(mockService.getRankingData).toHaveBeenCalledWith('org-1', 'MONTHLY', '2026-05', undefined);
    });
  });
});
