import { Test, TestingModule } from '@nestjs/testing';
import { CompanyService } from './company.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotFoundException } from '@nestjs/common';

describe('CompanyService', () => {
  let service: CompanyService;
  let mockPrisma: any;

  const mockCompany = { id: 'company-1', name: 'Test Corp', creditCode: '123456', address: 'Beijing' };

  beforeEach(async () => {
    mockPrisma = {
      company: {
        findFirst: jest.fn().mockResolvedValue(mockCompany),
        findUnique: jest.fn().mockResolvedValue(mockCompany),
        update: jest.fn().mockImplementation((args: any) => Promise.resolve({ id: args.where.id, ...args.data })),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CompanyService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<CompanyService>(CompanyService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getFirst', () => {
    it('should return the first company', async () => {
      const result = await service.getFirst();
      expect(result.name).toBe('Test Corp');
    });

    it('should throw NotFoundException when no company exists', async () => {
      mockPrisma.company.findFirst.mockResolvedValueOnce(null);
      await expect(service.getFirst()).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update company info', async () => {
      const dto = { name: 'Updated Corp', creditCode: '654321' } as any;
      const result = await service.update('company-1', dto);
      expect(mockPrisma.company.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'company-1' }, data: dto }),
      );
    });

    it('should throw NotFoundException for non-existent company', async () => {
      mockPrisma.company.findUnique.mockResolvedValueOnce(null);
      await expect(service.update('bad-id', {} as any)).rejects.toThrow(NotFoundException);
    });
  });
});
