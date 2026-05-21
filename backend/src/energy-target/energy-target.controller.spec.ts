import { Test, TestingModule } from '@nestjs/testing';
import { EnergyTargetController } from './energy-target.controller';

describe('EnergyTargetController', () => {
  let controller: EnergyTargetController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [EnergyTargetController],
    }).compile();

    controller = module.get<EnergyTargetController>(EnergyTargetController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
