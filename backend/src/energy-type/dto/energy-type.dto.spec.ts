import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateEnergyTypeDto } from './create-energy-type.dto';
import { UpdateEnergyTypeDto } from './update-energy-type.dto';

describe('EnergyType DTO validation', () => {
  it('rejects create payloads that exceed database string limits', async () => {
    const dto = plainToInstance(CreateEnergyTypeDto, {
      code: 'ENERGY_TYPE_CODE_OVER_20',
      name: 'x'.repeat(51),
      standardUnit: 'x'.repeat(21),
      tceFactorRef: 1,
    });

    const errors = await validate(dto);

    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining(['code', 'name', 'standardUnit']),
    );
  });

  it('rejects update payloads that exceed database string limits', async () => {
    const dto = plainToInstance(UpdateEnergyTypeDto, {
      name: 'x'.repeat(51),
      standardUnit: 'x'.repeat(21),
    });

    const errors = await validate(dto);

    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining(['name', 'standardUnit']),
    );
  });
});
