import { Test, TestingModule } from '@nestjs/testing';
import { AuditController } from './audit.controller';
import { AuditService } from './audit.service';

describe('AuditController', () => {
  let controller: AuditController;
  let mockService: any;

  beforeEach(async () => {
    mockService = {
      query: jest.fn().mockResolvedValue({ total: 0, list: [] }),
      getActions: jest.fn().mockResolvedValue(['CREATE', 'UPDATE']),
      getResources: jest.fn().mockResolvedValue(['AlertRule', 'User']),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuditController],
      providers: [{ provide: AuditService, useValue: mockService }],
    }).compile();

    controller = module.get<AuditController>(AuditController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('query', () => {
    it('should delegate to auditService.query with parsed pagination', async () => {
      await controller.query('user-1', 'CREATE', 'AlertRule', undefined, undefined, '1', '20');
      expect(mockService.query).toHaveBeenCalledWith({
        userId: 'user-1', action: 'CREATE', resource: 'AlertRule',
        startDate: undefined, endDate: undefined, page: 1, pageSize: 20,
      });
    });

    it('should handle missing pagination params', async () => {
      await controller.query();
      expect(mockService.query).toHaveBeenCalledWith({
        userId: undefined, action: undefined, resource: undefined,
        startDate: undefined, endDate: undefined, page: undefined, pageSize: undefined,
      });
    });
  });

  describe('getActions', () => {
    it('should delegate to auditService.getActions', async () => {
      const result = await controller.getActions();
      expect(result).toEqual(['CREATE', 'UPDATE']);
    });
  });
});
