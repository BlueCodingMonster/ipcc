import { Test, TestingModule } from '@nestjs/testing';
import { EnergyTypeController } from './energy-type.controller';
import { EnergyTypeService } from './energy-type.service';
import { CACHE_MANAGER } from '@nestjs/cache-manager';

describe('EnergyTypeController', () => {
  let controller: EnergyTypeController;
  let mockService: any;
  let mockCache: any;

  beforeEach(async () => {
    mockService = {
      findAll: jest.fn().mockResolvedValue([{ id: 'et-1', code: 'ELEC' }]),
      create: jest.fn().mockResolvedValue({ id: 'et-new' }),
      update: jest.fn().mockResolvedValue({ id: 'et-1' }),
      remove: jest.fn().mockResolvedValue({ id: 'et-1' }),
    };
    mockCache = { del: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [EnergyTypeController],
      providers: [
        { provide: EnergyTypeService, useValue: mockService },
        { provide: CACHE_MANAGER, useValue: mockCache },
      ],
    }).compile();

    controller = module.get<EnergyTypeController>(EnergyTypeController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('findAll', () => {
    it('should delegate to energyTypeService.findAll', async () => {
      const result = await controller.findAll();
      expect(mockService.findAll).toHaveBeenCalled();
      expect(result).toEqual([{ id: 'et-1', code: 'ELEC' }]);
    });
  });

  describe('create', () => {
    it('should delegate to service and invalidate cache', async () => {
      const dto = {
        code: 'GAS',
        name: 'Gas',
        standardUnit: 'm3',
        tceFactorRef: 1.33,
        sortOrder: 2,
        isActive: true,
      } as any;
      await controller.create(dto);
      expect(mockService.create).toHaveBeenCalledWith(dto);
      expect(mockCache.del).toHaveBeenCalledWith('energy-types-list');
    });
  });

  describe('remove', () => {
    it('should delegate to service and invalidate cache', async () => {
      await controller.remove('et-1');
      expect(mockService.remove).toHaveBeenCalledWith('et-1');
      expect(mockCache.del).toHaveBeenCalledWith('energy-types-list');
    });
  });
});
