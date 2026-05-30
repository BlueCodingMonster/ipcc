import { Test, TestingModule } from '@nestjs/testing';
import { MeasurePointService } from './measure-point.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotFoundException, BadRequestException } from '@nestjs/common';

describe('MeasurePointService', () => {
  let service: MeasurePointService;
  let mockPrisma: any;

  const mockMeasurePoint = {
    id: 'mp-1',
    code: 'MP-001',
    name: 'Test MP',
    orgUnitId: 'org-1',
    energyTypeId: 'et-1',
    inputUnitId: 'uc-1',
    isActive: true,
    installDate: new Date(),
  };

  beforeEach(async () => {
    mockPrisma = {
      measurePoint: {
        findMany: jest.fn().mockResolvedValue([mockMeasurePoint]),
        findUnique: jest.fn().mockResolvedValue(mockMeasurePoint),
        create: jest.fn().mockImplementation((args: any) => Promise.resolve({ id: 'mp-new', ...args.data })),
        update: jest.fn().mockImplementation((args: any) => Promise.resolve({ id: args.where.id, ...args.data })),
        delete: jest.fn().mockResolvedValue({ id: 'mp-1' }),
      },
      orgUnit: {
        findUnique: jest.fn().mockResolvedValue({ id: 'org-1', name: 'Test Org' }),
      },
      energyType: {
        findUnique: jest.fn().mockResolvedValue({ id: 'et-1', name: '电力' }),
      },
      unitConversion: {
        findUnique: jest.fn().mockResolvedValue({ id: 'uc-1', energyTypeId: 'et-1', unitCode: 'kWh' }),
      },
      energyRecord: {
        count: jest.fn().mockResolvedValue(0),
      },
      alertRecord: {
        count: jest.fn().mockResolvedValue(0),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MeasurePointService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<MeasurePointService>(MeasurePointService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('should return measure points with includes', async () => {
      const result = await service.findAll({});
      expect(Array.isArray(result)).toBe(true);
      expect(mockPrisma.measurePoint.findMany).toHaveBeenCalled();
    });

    it('should filter by orgUnitId and energyTypeId', async () => {
      await service.findAll({ orgUnitId: 'org-1', energyTypeId: 'et-1' });
      expect(mockPrisma.measurePoint.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { orgUnitId: 'org-1', energyTypeId: 'et-1' } }),
      );
    });
  });

  describe('findOne', () => {
    it('should return a measure point with includes', async () => {
      const result = await service.findOne('mp-1');
      expect(result.id).toBe('mp-1');
    });

    it('should throw NotFoundException for non-existent id', async () => {
      mockPrisma.measurePoint.findUnique.mockResolvedValueOnce(null);
      await expect(service.findOne('bad-id')).rejects.toThrow(NotFoundException);
    });
  });

  describe('create', () => {
    const dto = { orgUnitId: 'org-1', energyTypeId: 'et-1', inputUnitId: 'uc-1', code: 'MP-002', name: 'New MP', dataSource: 'MANUAL', collectCycle: 'MONTHLY' };

    it('should create a measure point', async () => {
      mockPrisma.measurePoint.findUnique.mockResolvedValueOnce(null); // no duplicate
      const result = await service.create(dto as any);
      expect(mockPrisma.measurePoint.create).toHaveBeenCalled();
      expect(result).toBeDefined();
    });

    it('should throw BadRequestException for invalid orgUnit', async () => {
      mockPrisma.orgUnit.findUnique.mockResolvedValueOnce(null);
      await expect(service.create(dto as any)).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for invalid energyType', async () => {
      mockPrisma.energyType.findUnique.mockResolvedValueOnce(null);
      await expect(service.create(dto as any)).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for invalid unitConversion', async () => {
      mockPrisma.unitConversion.findUnique.mockResolvedValueOnce(null);
      await expect(service.create(dto as any)).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for duplicate code', async () => {
      mockPrisma.measurePoint.findUnique.mockResolvedValueOnce({ id: 'existing' });
      await expect(service.create(dto as any)).rejects.toThrow(BadRequestException);
    });
  });

  describe('update', () => {
    it('should update a measure point', async () => {
      const result = await service.update('mp-1', { name: 'Updated' } as any);
      expect(mockPrisma.measurePoint.update).toHaveBeenCalled();
      expect(result).toBeDefined();
    });

    it('should throw NotFoundException for non-existent id', async () => {
      mockPrisma.measurePoint.findUnique.mockResolvedValueOnce(null);
      await expect(service.update('bad-id', {} as any)).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('should delete a measure point', async () => {
      const result = await service.remove('mp-1');
      expect(mockPrisma.measurePoint.delete).toHaveBeenCalledWith({ where: { id: 'mp-1' } });
    });

    it('should throw NotFoundException for non-existent id', async () => {
      mockPrisma.measurePoint.findUnique.mockResolvedValueOnce(null);
      await expect(service.remove('bad-id')).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if linked to energy records', async () => {
      mockPrisma.energyRecord.count.mockResolvedValueOnce(5);
      await expect(service.remove('mp-1')).rejects.toThrow(BadRequestException);
    });
  });
});
