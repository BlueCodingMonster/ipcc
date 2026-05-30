import { Test, TestingModule } from '@nestjs/testing';
import { EnergyTypeService } from './energy-type.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotFoundException, BadRequestException } from '@nestjs/common';

describe('EnergyTypeService', () => {
  let service: EnergyTypeService;
  let mockPrisma: any;

  const mockEnergyType = {
    id: 'et-1',
    code: 'ELEC',
    name: '电力',
    standardUnit: 'kWh',
    tceFactorRef: 0.1229,
    sortOrder: 1,
    isActive: true,
    unitConversions: [],
  };

  beforeEach(async () => {
    mockPrisma = {
      energyType: {
        findMany: jest.fn().mockResolvedValue([mockEnergyType]),
        findUnique: jest.fn().mockResolvedValue(mockEnergyType),
        create: jest.fn().mockImplementation((args: any) => Promise.resolve({ id: 'et-new', ...args.data })),
        update: jest.fn().mockImplementation((args: any) => Promise.resolve({ id: args.where.id, ...args.data })),
        delete: jest.fn().mockResolvedValue({ id: 'et-1' }),
      },
      measurePoint: {
        count: jest.fn().mockResolvedValue(0),
      },
      energyRecord: {
        count: jest.fn().mockResolvedValue(0),
      },
      unitConversion: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EnergyTypeService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<EnergyTypeService>(EnergyTypeService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('should return all energy types with unit conversions', async () => {
      const result = await service.findAll();
      expect(Array.isArray(result)).toBe(true);
      expect(mockPrisma.energyType.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ include: expect.objectContaining({ unitConversions: expect.any(Object) }) }),
      );
    });
  });

  describe('findOne', () => {
    it('should return a single energy type', async () => {
      const result = await service.findOne('et-1');
      expect(result.code).toBe('ELEC');
    });

    it('should throw NotFoundException for non-existent id', async () => {
      mockPrisma.energyType.findUnique.mockResolvedValueOnce(null);
      await expect(service.findOne('bad-id')).rejects.toThrow(NotFoundException);
    });
  });

  describe('create', () => {
    const dto = { code: 'GAS', name: '天然气', standardUnit: 'm³', tceFactorRef: 1.33, sortOrder: 2, isActive: true };

    it('should create an energy type', async () => {
      mockPrisma.energyType.findUnique.mockResolvedValueOnce(null); // no duplicate
      const result = await service.create(dto as any);
      expect(mockPrisma.energyType.create).toHaveBeenCalled();
      expect(result).toBeDefined();
    });

    it('should throw BadRequestException for duplicate code', async () => {
      mockPrisma.energyType.findUnique.mockResolvedValueOnce({ id: 'existing' });
      await expect(service.create(dto as any)).rejects.toThrow(BadRequestException);
    });
  });

  describe('update', () => {
    it('should update an energy type', async () => {
      const result = await service.update('et-1', { name: 'Updated' } as any);
      expect(mockPrisma.energyType.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'et-1' }, data: { name: 'Updated' } }),
      );
      expect(result).toBeDefined();
    });

    it('should throw NotFoundException for non-existent id', async () => {
      mockPrisma.energyType.findUnique.mockResolvedValueOnce(null);
      await expect(service.update('bad-id', { name: 'X' } as any)).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('should delete an energy type with no links', async () => {
      const result = await service.remove('et-1');
      expect(mockPrisma.energyType.delete).toHaveBeenCalledWith({ where: { id: 'et-1' } });
    });

    it('should throw NotFoundException for non-existent id', async () => {
      mockPrisma.energyType.findUnique.mockResolvedValueOnce(null);
      await expect(service.remove('bad-id')).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if linked to measure points', async () => {
      mockPrisma.measurePoint.count.mockResolvedValueOnce(2);
      await expect(service.remove('et-1')).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if linked to energy records', async () => {
      mockPrisma.energyRecord.count.mockResolvedValueOnce(5);
      await expect(service.remove('et-1')).rejects.toThrow(BadRequestException);
    });
  });
});
