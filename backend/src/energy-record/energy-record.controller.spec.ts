import { Test, TestingModule } from '@nestjs/testing';
import { EnergyRecordController } from './energy-record.controller';
import { EnergyRecordService } from './energy-record.service';
import { RecordStatus } from '@prisma/client';

describe('EnergyRecordController', () => {
  let controller: EnergyRecordController;
  let mockService: any;

  beforeEach(async () => {
    mockService = {
      findAll: jest.fn().mockResolvedValue([{ id: 'er-1', value: 100 }]),
      findOne: jest.fn().mockResolvedValue({ id: 'er-1', value: 100, correctionLogs: [] }),
      create: jest.fn().mockResolvedValue({ id: 'er-new' }),
      correct: jest.fn().mockResolvedValue({ id: 'er-1', value: 150 }),
      audit: jest.fn().mockResolvedValue({ id: 'er-1', status: RecordStatus.CONFIRMED }),
      voidRecord: jest.fn().mockResolvedValue({ success: true }),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [EnergyRecordController],
      providers: [{ provide: EnergyRecordService, useValue: mockService }],
    }).compile();

    controller = module.get<EnergyRecordController>(EnergyRecordController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('findAll', () => {
    it('should delegate to energyRecordService.findAll', async () => {
      await controller.findAll('org-1', undefined, 'MONTHLY' as any, '2026-05', RecordStatus.CONFIRMED, 'false');
      expect(mockService.findAll).toHaveBeenCalledWith({
        orgUnitId: 'org-1', energyTypeId: undefined, periodType: 'MONTHLY',
        period: '2026-05', status: RecordStatus.CONFIRMED, includeChildren: 'false',
      });
    });
  });

  describe('findOne', () => {
    it('should delegate to energyRecordService.findOne', async () => {
      const result = await controller.findOne('er-1');
      expect(mockService.findOne).toHaveBeenCalledWith('er-1');
      expect(result.value).toBe(100);
    });
  });

  describe('create', () => {
    it('should delegate to energyRecordService.create', async () => {
      const dto = { measurePointId: 'mp-1', periodType: 'MONTHLY', period: '2026-05', rawValue: 100 } as any;
      await controller.create(dto, { id: 'user-1', orgScopeIds: [] } as any);
      expect(mockService.create).toHaveBeenCalledWith(dto, 'user-1', []);
    });
  });

  describe('correct', () => {
    it('should delegate to energyRecordService.correct', async () => {
      const dto = { rawValue: 150, reason: 'typo' } as any;
      await controller.correct('er-1', dto, { id: 'user-1', orgScopeIds: [] } as any);
      expect(mockService.correct).toHaveBeenCalledWith('er-1', dto, 'user-1', []);
    });
  });

  describe('audit', () => {
    it('should delegate to energyRecordService.audit', async () => {
      const dto = { status: RecordStatus.CONFIRMED } as any;
      await controller.audit('er-1', dto, { id: 'user-1', orgScopeIds: [] } as any);
      expect(mockService.audit).toHaveBeenCalledWith('er-1', dto, 'user-1', []);
    });
  });

  describe('remove', () => {
    it('should delegate to energyRecordService.voidRecord', async () => {
      await controller.remove('er-1', 'bad data', { id: 'user-1', orgScopeIds: [] } as any);
      expect(mockService.voidRecord).toHaveBeenCalledWith('er-1', 'bad data', 'user-1', []);
    });
  });
});
