import { Test, TestingModule } from '@nestjs/testing';
import { MeasurePointController } from './measure-point.controller';
import { MeasurePointService } from './measure-point.service';

describe('MeasurePointController', () => {
  let controller: MeasurePointController;
  let mockService: any;

  beforeEach(async () => {
    mockService = {
      findAll: jest.fn().mockResolvedValue([{ id: 'mp-1' }]),
      findOne: jest.fn().mockResolvedValue({ id: 'mp-1' }),
      create: jest.fn().mockResolvedValue({ id: 'mp-new' }),
      update: jest.fn().mockResolvedValue({ id: 'mp-1' }),
      remove: jest.fn().mockResolvedValue({ id: 'mp-1' }),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [MeasurePointController],
      providers: [{ provide: MeasurePointService, useValue: mockService }],
    }).compile();

    controller = module.get<MeasurePointController>(MeasurePointController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('findAll', () => {
    it('should delegate to service with filters', async () => {
      await controller.findAll('org-1', 'et-1', 'true');
      expect(mockService.findAll).toHaveBeenCalledWith({ orgUnitId: 'org-1', energyTypeId: 'et-1', isActive: 'true' });
    });
  });

  describe('findOne', () => {
    it('should delegate to service', async () => {
      const result = await controller.findOne('mp-1');
      expect(mockService.findOne).toHaveBeenCalledWith('mp-1');
      expect(result.id).toBe('mp-1');
    });
  });

  describe('create', () => {
    it('should delegate to service', async () => {
      await controller.create({ code: 'MP-NEW' } as any);
      expect(mockService.create).toHaveBeenCalledWith({ code: 'MP-NEW' });
    });
  });

  describe('remove', () => {
    it('should delegate to service', async () => {
      await controller.remove('mp-1');
      expect(mockService.remove).toHaveBeenCalledWith('mp-1');
    });
  });
});
