import { Test, TestingModule } from '@nestjs/testing';
import { EnergyTargetController } from './energy-target.controller';
import { EnergyTargetService } from './energy-target.service';

describe('EnergyTargetController', () => {
  let controller: EnergyTargetController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [EnergyTargetController],
      providers: [
        { provide: EnergyTargetService, useValue: { upsertTarget: jest.fn(), getTargetCompletion: jest.fn() } },
      ],
    }).compile();

    controller = module.get<EnergyTargetController>(EnergyTargetController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
