import { Test, TestingModule } from '@nestjs/testing';
import { EnergyTargetService } from './energy-target.service';
import { PrismaService } from '../prisma/prisma.service';

describe('EnergyTargetService', () => {
  let service: EnergyTargetService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EnergyTargetService,
        { provide: PrismaService, useValue: { energyTarget: { upsert: jest.fn(), findMany: jest.fn() }, orgUnit: { findMany: jest.fn() }, energyStats: { findMany: jest.fn() } } },
      ],
    }).compile();

    service = module.get<EnergyTargetService>(EnergyTargetService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
