import { Test, TestingModule } from '@nestjs/testing';
import { OrgUnitService } from './org-unit.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotFoundException, BadRequestException } from '@nestjs/common';

describe('OrgUnitService', () => {
  let service: OrgUnitService;
  let mockPrisma: any;

  beforeEach(async () => {
    mockPrisma = {
      company: {
        findUnique: jest.fn().mockResolvedValue({ id: 'company-1', name: 'Test Company' }),
      },
      orgUnit: {
        findUnique: jest.fn().mockResolvedValue({ id: 'org-1', companyId: 'company-1', code: 'ORG001', parentId: null }),
        findMany: jest.fn().mockResolvedValue([
          { id: 'org-1', parentId: null, sortOrder: 1 },
          { id: 'org-2', parentId: 'org-1', sortOrder: 1 },
        ]),
        create: jest.fn().mockImplementation((args: any) => Promise.resolve({ id: 'org-new', ...args.data })),
        update: jest.fn().mockImplementation((args: any) => Promise.resolve({ id: args.where.id, ...args.data })),
        delete: jest.fn().mockResolvedValue({ id: 'org-1' }),
        count: jest.fn().mockResolvedValue(0),
      },
      measurePoint: {
        count: jest.fn().mockResolvedValue(0),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrgUnitService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<OrgUnitService>(OrgUnitService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    const dto = { companyId: 'company-1', code: 'ORG002', name: 'New Org', level: 'FACTORY' as any, isActive: true, sortOrder: 2 };

    it('should create an org unit', async () => {
      mockPrisma.orgUnit.findUnique.mockResolvedValueOnce(null); // no duplicate code
      const result = await service.create(dto as any);
      expect(mockPrisma.orgUnit.create).toHaveBeenCalled();
      expect(result).toBeDefined();
    });

    it('should throw NotFoundException for non-existent company', async () => {
      mockPrisma.company.findUnique.mockResolvedValueOnce(null);
      await expect(service.create(dto as any)).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException for non-existent parent', async () => {
      mockPrisma.orgUnit.findUnique.mockResolvedValueOnce(null);
      await expect(service.create({ ...dto, parentId: 'bad-parent' } as any)).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException for duplicate code', async () => {
      mockPrisma.orgUnit.findUnique
        .mockResolvedValueOnce({ id: 'parent-1' }) // parent check
        .mockResolvedValueOnce({ id: 'existing' }); // duplicate code check
      await expect(service.create({ ...dto, parentId: 'parent-1' } as any)).rejects.toThrow(BadRequestException);
    });
  });

  describe('update', () => {
    it('should update an org unit', async () => {
      const result = await service.update('org-1', { name: 'Updated' } as any);
      expect(mockPrisma.orgUnit.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'org-1' }, data: { name: 'Updated' } }),
      );
      expect(result).toBeDefined();
    });

    it('should throw NotFoundException for non-existent id', async () => {
      mockPrisma.orgUnit.findUnique.mockResolvedValueOnce(null);
      await expect(service.update('bad-id', { name: 'X' } as any)).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when changing to existing code', async () => {
      mockPrisma.orgUnit.findUnique
        .mockResolvedValueOnce({ id: 'org-1', companyId: 'company-1', code: 'OLD' }) // find for update
        .mockResolvedValueOnce({ id: 'org-2' }); // duplicate code check
      await expect(service.update('org-1', { code: 'DUPLICATE' } as any)).rejects.toThrow(BadRequestException);
    });
  });

  describe('remove', () => {
    it('should delete an org unit with no children and no links', async () => {
      mockPrisma.orgUnit.findUnique.mockResolvedValueOnce({ id: 'org-1', children: [] });
      const result = await service.remove('org-1');
      expect(mockPrisma.orgUnit.delete).toHaveBeenCalledWith({ where: { id: 'org-1' } });
    });

    it('should throw NotFoundException for non-existent id', async () => {
      mockPrisma.orgUnit.findUnique.mockResolvedValueOnce(null);
      await expect(service.remove('bad-id')).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if has children', async () => {
      mockPrisma.orgUnit.findUnique.mockResolvedValueOnce({ id: 'org-1', children: [{ id: 'child-1' }] });
      await expect(service.remove('org-1')).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if linked to measure points', async () => {
      mockPrisma.orgUnit.findUnique.mockResolvedValueOnce({ id: 'org-1', children: [] });
      mockPrisma.measurePoint.count.mockResolvedValueOnce(3);
      await expect(service.remove('org-1')).rejects.toThrow(BadRequestException);
    });
  });

  describe('getTree', () => {
    it('should return tree structure', async () => {
      const result = await service.getTree();
      expect(Array.isArray(result)).toBe(true);
      expect(result).toHaveLength(1); // root node
      expect(result[0].children).toHaveLength(1); // child node
    });
  });
});
