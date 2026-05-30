import { Test, TestingModule } from '@nestjs/testing';
import { AuditService } from './audit.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AuditService', () => {
  let service: AuditService;
  let mockPrisma: any;

  const mockLog = {
    id: 'log-1',
    userId: 'user-1',
    username: 'admin',
    action: 'CREATE',
    resource: 'AlertRule',
    resourceId: 'rule-1',
    details: { before: {}, after: {} },
    ipAddress: '127.0.0.1',
    createdAt: new Date(),
  };

  beforeEach(async () => {
    mockPrisma = {
      auditLog: {
        create: jest.fn().mockResolvedValue(mockLog),
        findMany: jest.fn().mockResolvedValue([mockLog]),
        count: jest.fn().mockResolvedValue(1),
        groupBy: jest.fn().mockResolvedValue([{ action: 'CREATE', _count: 1 }]),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuditService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<AuditService>(AuditService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('log', () => {
    it('should create an audit log entry', async () => {
      const result = await service.log({
        userId: 'user-1',
        username: 'admin',
        action: 'CREATE',
        resource: 'AlertRule',
        resourceId: 'rule-1',
      });

      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ action: 'CREATE', resource: 'AlertRule' }) }),
      );
      expect(result.id).toBe('log-1');
    });
  });

  describe('query', () => {
    it('should query with pagination', async () => {
      const result = await service.query({ page: 1, pageSize: 10 });

      expect(mockPrisma.auditLog.count).toHaveBeenCalled();
      expect(mockPrisma.auditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 0, take: 10 }),
      );
      expect(result.total).toBe(1);
      expect(result.list).toHaveLength(1);
    });

    it('should apply filters', async () => {
      await service.query({ action: 'CREATE', resource: 'AlertRule', page: 1, pageSize: 20 });

      const countCall = mockPrisma.auditLog.count.mock.calls[0]?.[0];
      expect(countCall?.where?.action).toBe('CREATE');
      expect(countCall?.where?.resource).toBe('AlertRule');
    });
  });

  describe('getActions', () => {
    it('should return distinct actions', async () => {
      const result = await service.getActions();
      expect(result).toEqual(['CREATE']);
    });
  });

  describe('getResources', () => {
    it('should return distinct resources', async () => {
      mockPrisma.auditLog.groupBy.mockResolvedValueOnce([{ resource: 'AlertRule', _count: 1 }]);
      const result = await service.getResources();
      expect(result).toEqual(['AlertRule']);
    });
  });
});
