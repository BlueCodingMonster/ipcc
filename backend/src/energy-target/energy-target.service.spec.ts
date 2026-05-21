import { Test, TestingModule } from '@nestjs/testing';
import { EnergyTargetService } from './energy-target.service';

describe('EnergyTargetService', () => {
  let service: EnergyTargetService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [EnergyTargetService],
    }).compile();

    service = module.get<EnergyTargetService>(EnergyTargetService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
