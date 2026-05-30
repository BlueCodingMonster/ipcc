import { Test, TestingModule } from '@nestjs/testing';
import { EnergyTargetService } from './energy-target.service';
import { PrismaService } from '../prisma/prisma.service';

describe('EnergyTargetService', () => {
  let service: EnergyTargetService;
  let mockPrisma: any;

  beforeEach(async () => {
    mockPrisma = {
      energyTarget: {
        upsert: jest.fn().mockImplementation((args: any) => Promise.resolve({
          id: 'target-1',
          orgUnitId: args.create?.orgUnitId || 'org-1',
          energyTypeId: args.create?.energyTypeId || 'et-1',
          periodType: args.create?.periodType || 'MONTHLY',
          period: args.create?.period || '2026-05',
          targetValue: args.create?.targetValue || 1000,
          targetTce: args.create?.targetTce || 0.1229,
        })),
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'target-1',
            orgUnitId: 'org-1',
            energyTypeId: 'et-1',
            periodType: 'MONTHLY',
            period: '2026-05',
            targetValue: 1000,
            targetTce: 0.1229,
            orgUnit: { id: 'org-1', name: 'Test Org', code: 'ORG001' },
            energyType: { id: 'et-1', name: '电力', standardUnit: 'kWh' },
          },
        ]),
      },
      orgUnit: {
        findMany: jest.fn().mockResolvedValue([{ id: 'org-1', parentId: null, isActive: true }]),
      },
      energyStats: {
        findMany: jest.fn().mockResolvedValue([
          { orgUnitId: 'org-1', energyTypeId: 'et-1', periodType: 'MONTHLY', period: '2026-05', totalValue: 800, totalTce: 0.09832 },
        ]),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EnergyTargetService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<EnergyTargetService>(EnergyTargetService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('upsertTarget', () => {
    it('should upsert an energy target', async () => {
      const result = await service.upsertTarget({
        orgUnitId: 'org-1',
        energyTypeId: 'et-1',
        periodType: 'MONTHLY',
        period: '2026-05',
        targetValue: 1000,
        targetTce: 0.1229,
        userId: 'user-1',
      });
      expect(mockPrisma.energyTarget.upsert).toHaveBeenCalled();
      expect(result).toBeDefined();
    });
  });

  describe('getTargetCompletion', () => {
    it('should return targets with completion rates', async () => {
      const result = await service.getTargetCompletion({
        orgUnitId: 'org-1',
        includeChildren: false,
        periodType: 'MONTHLY',
        period: '2026-05',
      });
      expect(Array.isArray(result)).toBe(true);
      expect(result[0]).toHaveProperty('completionRate');
      expect(result[0].completionRate).toBe(80); // 800/1000 * 100
    });

    it('should include children when requested', async () => {
      mockPrisma.orgUnit.findMany.mockResolvedValueOnce([
        { id: 'org-1', parentId: null, isActive: true },
        { id: 'org-2', parentId: 'org-1', isActive: true },
      ]);
      mockPrisma.energyTarget.findMany.mockResolvedValueOnce([
        {
          id: 'target-1', orgUnitId: 'org-1', energyTypeId: 'et-1', periodType: 'MONTHLY', period: '2026-05',
          targetValue: 1000, targetTce: 0.1229,
          orgUnit: { id: 'org-1', name: 'Parent Org', code: 'ORG001' },
          energyType: { id: 'et-1', name: '电力', standardUnit: 'kWh' },
        },
        {
          id: 'target-2', orgUnitId: 'org-2', energyTypeId: 'et-1', periodType: 'MONTHLY', period: '2026-05',
          targetValue: 500, targetTce: 0.06,
          orgUnit: { id: 'org-2', name: 'Child Org', code: 'ORG002' },
          energyType: { id: 'et-1', name: '电力', standardUnit: 'kWh' },
        },
      ]);

      const result = await service.getTargetCompletion({
        orgUnitId: 'org-1',
        includeChildren: true,
        periodType: 'MONTHLY',
        period: '2026-05',
      });
      expect(result).toHaveLength(2);
    });

    it('should handle zero target value', async () => {
      mockPrisma.energyTarget.findMany.mockResolvedValueOnce([
        {
          id: 'target-1', orgUnitId: 'org-1', energyTypeId: 'et-1', periodType: 'MONTHLY', period: '2026-05',
          targetValue: 0, targetTce: 0,
          orgUnit: { id: 'org-1', name: 'Test Org', code: 'ORG001' },
          energyType: { id: 'et-1', name: '电力', standardUnit: 'kWh' },
        },
      ]);

      const result = await service.getTargetCompletion({
        orgUnitId: 'org-1', includeChildren: false, periodType: 'MONTHLY', period: '2026-05',
      });
      expect(result[0].completionRate).toBe(0);
    });
  });
});
