import { Test, TestingModule } from '@nestjs/testing';
import { EquipmentService } from './equipment.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotFoundException, BadRequestException } from '@nestjs/common';

describe('EquipmentService', () => {
  let service: EquipmentService;
  let mockPrisma: any;

  beforeEach(async () => {
    mockPrisma = {
      orgUnit: {
        findUnique: jest.fn().mockResolvedValue({ id: 'org-1', name: 'Test Org' }),
      },
      equipment: {
        findMany: jest.fn().mockResolvedValue([{ id: 'eq-1', code: 'EQ001', name: 'Test Equipment' }]),
        findUnique: jest.fn().mockResolvedValue({ id: 'eq-1', code: 'EQ001', name: 'Test Equipment' }),
        create: jest.fn().mockImplementation((args: any) => Promise.resolve({ id: 'eq-new', ...args.data })),
        update: jest.fn().mockImplementation((args: any) => Promise.resolve({ id: args.where.id, ...args.data })),
        delete: jest.fn().mockResolvedValue({ id: 'eq-1' }),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EquipmentService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<EquipmentService>(EquipmentService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findByOrgUnit', () => {
    it('should return equipment list for valid orgUnitId', async () => {
      const result = await service.findByOrgUnit('org-1');
      expect(Array.isArray(result)).toBe(true);
      expect(mockPrisma.equipment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { orgUnitId: 'org-1' } }),
      );
    });

    it('should throw NotFoundException for non-existent org', async () => {
      mockPrisma.orgUnit.findUnique.mockResolvedValueOnce(null);
      await expect(service.findByOrgUnit('bad-org')).rejects.toThrow(NotFoundException);
    });
  });

  describe('create', () => {
    const dto = {
      orgUnitId: 'org-1',
      code: 'EQ002',
      name: 'New Equipment',
      equipmentType: 'Pump',
      ratedPower: 100,
    };

    it('should create equipment', async () => {
      mockPrisma.equipment.findUnique.mockResolvedValueOnce(null); // no duplicate
      const result = await service.create(dto as any);
      expect(mockPrisma.equipment.create).toHaveBeenCalled();
      expect(result).toBeDefined();
    });

    it('should throw BadRequestException for duplicate code', async () => {
      mockPrisma.equipment.findUnique.mockResolvedValueOnce({ id: 'existing' });
      await expect(service.create(dto as any)).rejects.toThrow(BadRequestException);
    });
  });

  describe('remove', () => {
    it('should delete equipment', async () => {
      const result = await service.remove('eq-1');
      expect(mockPrisma.equipment.delete).toHaveBeenCalledWith({ where: { id: 'eq-1' } });
    });

    it('should throw NotFoundException for non-existent id', async () => {
      mockPrisma.equipment.findUnique.mockResolvedValueOnce(null);
      await expect(service.remove('bad-id')).rejects.toThrow(NotFoundException);
    });
  });
});
