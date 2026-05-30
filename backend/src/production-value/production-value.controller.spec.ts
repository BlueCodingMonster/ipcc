import { Test, TestingModule } from '@nestjs/testing';
import { ProductionValueController } from './production-value.controller';
import { ProductionValueService } from './production-value.service';

describe('ProductionValueController', () => {
  let controller: ProductionValueController;
  let mockService: any;

  beforeEach(async () => {
    mockService = {
      findAll: jest.fn().mockResolvedValue([{ id: 'pv-1', value: 5000 }]),
      findOne: jest.fn().mockResolvedValue({ id: 'pv-1', value: 5000 }),
      create: jest.fn().mockResolvedValue({ id: 'pv-new' }),
      update: jest.fn().mockResolvedValue({ id: 'pv-1' }),
      audit: jest.fn().mockResolvedValue({ id: 'pv-1', status: 'CONFIRMED' }),
      remove: jest.fn().mockResolvedValue({ success: true }),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ProductionValueController],
      providers: [{ provide: ProductionValueService, useValue: mockService }],
    }).compile();

    controller = module.get<ProductionValueController>(ProductionValueController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('findAll', () => {
    it('should delegate to service with filters', async () => {
      await controller.findAll('org-1', 'MONTHLY' as any, '2026-05', 'CONFIRMED' as any, 'false');
      expect(mockService.findAll).toHaveBeenCalledWith({
        orgUnitId: 'org-1', periodType: 'MONTHLY', period: '2026-05', status: 'CONFIRMED', includeChildren: 'false',
      });
    });
  });

  describe('findOne', () => {
    it('should delegate to service', async () => {
      const result = await controller.findOne('pv-1');
      expect(mockService.findOne).toHaveBeenCalledWith('pv-1');
      expect(result.id).toBe('pv-1');
    });
  });

  describe('create', () => {
    it('should delegate to service', async () => {
      const dto = { orgUnitId: 'org-1', periodType: 'MONTHLY', period: '2026-06', value: 3000 } as any;
      await controller.create(dto, { id: 'user-1', orgScopeIds: [] } as any);
      expect(mockService.create).toHaveBeenCalledWith(dto, 'user-1', []);
    });
  });

  describe('remove', () => {
    it('should delegate to service', async () => {
      await controller.remove('pv-1', { id: 'user-1', orgScopeIds: [] } as any);
      expect(mockService.remove).toHaveBeenCalledWith('pv-1', []);
    });
  });
});
