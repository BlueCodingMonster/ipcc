import { Test, TestingModule } from '@nestjs/testing';
import { AlertController } from './alert.controller';
import { AlertService } from './alert.service';
import { AlertStatus, AlertLevel } from '@prisma/client';

describe('AlertController', () => {
  let controller: AlertController;
  let mockService: any;

  beforeEach(async () => {
    mockService = {
      findAllRules: jest.fn().mockResolvedValue([{ id: 'rule-1' }]),
      upsertRule: jest.fn().mockResolvedValue({ id: 'rule-1' }),
      updateRule: jest.fn().mockResolvedValue({ id: 'rule-1' }),
      removeRule: jest.fn().mockResolvedValue({ success: true }),
      findAllRecords: jest.fn().mockResolvedValue([{ id: 'ar-1' }]),
      handleRecord: jest.fn().mockResolvedValue({ id: 'ar-1', status: AlertStatus.CLOSED }),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AlertController],
      providers: [{ provide: AlertService, useValue: mockService }],
    }).compile();

    controller = module.get<AlertController>(AlertController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('findAllRules', () => {
    it('should delegate to alertService.findAllRules', async () => {
      const result = await controller.findAllRules('org-1');
      expect(mockService.findAllRules).toHaveBeenCalledWith({ orgUnitId: 'org-1' });
      expect(result).toEqual([{ id: 'rule-1' }]);
    });
  });

  describe('createRule', () => {
    it('should delegate to alertService.upsertRule', async () => {
      const dto = { orgUnitId: 'org-1', energyTypeId: 'et-1', thresholdIncrease: 3.0, thresholdDecrease: 0.2 };
      const user = { id: 'user-1', orgScopeIds: [] };
      await controller.createRule(dto as any, user as any);
      expect(mockService.upsertRule).toHaveBeenCalledWith(dto, 'user-1', []);
    });
  });

  describe('findAllRecords', () => {
    it('should delegate to alertService.findAllRecords with filters', async () => {
      await controller.findAllRecords('org-1', AlertStatus.OPEN, AlertLevel.CRITICAL, 'true');
      expect(mockService.findAllRecords).toHaveBeenCalledWith({
        orgUnitId: 'org-1', status: AlertStatus.OPEN, level: AlertLevel.CRITICAL, includeChildren: 'true',
      });
    });
  });
});
