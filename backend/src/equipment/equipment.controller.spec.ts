import { Test, TestingModule } from '@nestjs/testing';
import { EquipmentController } from './equipment.controller';
import { EquipmentService } from './equipment.service';

describe('EquipmentController', () => {
  let controller: EquipmentController;
  let mockService: any;

  beforeEach(async () => {
    mockService = {
      findByOrgUnit: jest.fn().mockResolvedValue([{ id: 'eq-1' }]),
      create: jest.fn().mockResolvedValue({ id: 'eq-new' }),
      remove: jest.fn().mockResolvedValue({ id: 'eq-1' }),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [EquipmentController],
      providers: [{ provide: EquipmentService, useValue: mockService }],
    }).compile();

    controller = module.get<EquipmentController>(EquipmentController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('findByOrgUnit', () => {
    it('should delegate to equipmentService.findByOrgUnit', async () => {
      await controller.findByOrgUnit('org-1');
      expect(mockService.findByOrgUnit).toHaveBeenCalledWith('org-1', undefined);
    });
  });

  describe('create', () => {
    it('should delegate to equipmentService.create', async () => {
      const dto = { orgUnitId: 'org-1', code: 'EQ001', name: 'Test' } as any;
      await controller.create(dto);
      expect(mockService.create).toHaveBeenCalledWith(dto);
    });
  });
});
