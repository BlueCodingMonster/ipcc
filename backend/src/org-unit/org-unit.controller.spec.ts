import { Test, TestingModule } from '@nestjs/testing';
import { OrgUnitController } from './org-unit.controller';
import { OrgUnitService } from './org-unit.service';
import { CACHE_MANAGER } from '@nestjs/cache-manager';

describe('OrgUnitController', () => {
  let controller: OrgUnitController;
  let mockService: any;
  let mockCache: any;

  beforeEach(async () => {
    mockService = {
      getTree: jest.fn().mockResolvedValue([{ id: 'org-1', children: [] }]),
      create: jest.fn().mockResolvedValue({ id: 'org-new' }),
      update: jest.fn().mockResolvedValue({ id: 'org-1' }),
      remove: jest.fn().mockResolvedValue({ id: 'org-1' }),
    };
    mockCache = { del: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [OrgUnitController],
      providers: [
        { provide: OrgUnitService, useValue: mockService },
        { provide: CACHE_MANAGER, useValue: mockCache },
      ],
    }).compile();

    controller = module.get<OrgUnitController>(OrgUnitController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getTree', () => {
    it('should delegate to orgUnitService.getTree', async () => {
      const result = await controller.getTree();
      expect(mockService.getTree).toHaveBeenCalled();
      expect(result).toEqual([{ id: 'org-1', children: [] }]);
    });
  });

  describe('create', () => {
    it('should delegate to service and invalidate cache', async () => {
      const dto = { companyId: 'c-1', code: 'ORG001', name: 'Test' } as any;
      await controller.create(dto);
      expect(mockService.create).toHaveBeenCalledWith(dto);
      expect(mockCache.del).toHaveBeenCalledWith('org-units-tree');
    });
  });

  describe('remove', () => {
    it('should delegate to service and invalidate cache', async () => {
      await controller.remove('org-1');
      expect(mockService.remove).toHaveBeenCalledWith('org-1');
      expect(mockCache.del).toHaveBeenCalledWith('org-units-tree');
    });
  });
});
