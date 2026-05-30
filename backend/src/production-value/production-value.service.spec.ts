import { Test, TestingModule } from '@nestjs/testing';
import { ProductionValueService } from './production-value.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { PeriodType, RecordStatus } from '@prisma/client';

describe('ProductionValueService', () => {
  let service: ProductionValueService;
  let mockPrisma: any;

  const mockRecord = {
    id: 'pv-1',
    orgUnitId: 'org-1',
    periodType: 'MONTHLY',
    period: '2026-05',
    value: 5000,
    productType: '产品A',
    status: RecordStatus.PENDING,
    createdBy: 'user-1',
    remarks: '',
  };

  beforeEach(async () => {
    mockPrisma = {
      orgUnit: {
        findMany: jest.fn().mockResolvedValue([{ id: 'org-1', parentId: null }]),
      },
      productionValue: {
        findMany: jest.fn().mockResolvedValue([mockRecord]),
        findUnique: jest.fn().mockResolvedValue(mockRecord),
        create: jest.fn().mockImplementation((args: any) => Promise.resolve({ id: 'pv-new', ...args.data })),
        update: jest.fn().mockImplementation((args: any) => Promise.resolve({ id: args.where.id, ...args.data })),
        delete: jest.fn().mockResolvedValue({ id: 'pv-1' }),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductionValueService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<ProductionValueService>(ProductionValueService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('should query with filters', async () => {
      const result = await service.findAll({ orgUnitId: 'org-1', periodType: PeriodType.MONTHLY });
      expect(Array.isArray(result)).toBe(true);
      expect(mockPrisma.productionValue.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ orgUnitId: 'org-1', periodType: PeriodType.MONTHLY }) }),
      );
    });

    it('should include children when requested', async () => {
      mockPrisma.orgUnit.findMany.mockResolvedValueOnce([
        { id: 'org-1', parentId: null },
        { id: 'org-2', parentId: 'org-1' },
      ]);
      await service.findAll({ orgUnitId: 'org-1', includeChildren: 'true' });
      const callArgs = mockPrisma.productionValue.findMany.mock.calls[0]?.[0];
      expect(callArgs?.where?.orgUnitId?.in).toContain('org-1');
      expect(callArgs?.where?.orgUnitId?.in).toContain('org-2');
    });
  });

  describe('findOne', () => {
    it('should return a record', async () => {
      const result = await service.findOne('pv-1');
      expect(result.id).toBe('pv-1');
    });

    it('should throw NotFoundException for non-existent id', async () => {
      mockPrisma.productionValue.findUnique.mockResolvedValueOnce(null);
      await expect(service.findOne('bad-id')).rejects.toThrow(NotFoundException);
    });
  });

  describe('create', () => {
    const dto = { orgUnitId: 'org-1', periodType: PeriodType.MONTHLY, period: '2026-06', value: 3000, productType: '产品B', remarks: '' };

    it('should create a production value record', async () => {
      mockPrisma.productionValue.findUnique.mockResolvedValueOnce(null); // no existing
      const result = await service.create(dto as any, 'user-1');
      expect(mockPrisma.productionValue.create).toHaveBeenCalled();
      expect(result).toBeDefined();
    });

    it('should throw BadRequestException for invalid periodType', async () => {
      await expect(service.create({ ...dto, periodType: 'DAILY' } as any, 'user-1')).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for duplicate record', async () => {
      mockPrisma.productionValue.findUnique.mockResolvedValueOnce({ id: 'existing' });
      await expect(service.create(dto as any, 'user-1')).rejects.toThrow(BadRequestException);
    });
  });

  describe('update', () => {
    it('should update a record and reset status to PENDING', async () => {
      const result = await service.update('pv-1', { value: 6000 } as any);
      expect(mockPrisma.productionValue.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ value: 6000, status: RecordStatus.PENDING }) }),
      );
    });

    it('should throw NotFoundException for non-existent id', async () => {
      mockPrisma.productionValue.findUnique.mockResolvedValueOnce(null);
      await expect(service.update('bad-id', {} as any)).rejects.toThrow(NotFoundException);
    });
  });

  describe('audit', () => {
    it('should update record status', async () => {
      const result = await service.audit('pv-1', { status: RecordStatus.CONFIRMED } as any);
      expect(mockPrisma.productionValue.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ status: RecordStatus.CONFIRMED }) }),
      );
    });

    it('should throw NotFoundException for non-existent id', async () => {
      mockPrisma.productionValue.findUnique.mockResolvedValueOnce(null);
      await expect(service.audit('bad-id', {} as any)).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('should delete a record', async () => {
      const result = await service.remove('pv-1');
      expect(mockPrisma.productionValue.delete).toHaveBeenCalledWith({ where: { id: 'pv-1' } });
      expect(result.success).toBe(true);
    });

    it('should throw NotFoundException for non-existent id', async () => {
      mockPrisma.productionValue.findUnique.mockResolvedValueOnce(null);
      await expect(service.remove('bad-id')).rejects.toThrow(NotFoundException);
    });
  });
});
