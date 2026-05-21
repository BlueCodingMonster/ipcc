import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsNumber, IsString } from 'class-validator';

export class CorrectEnergyRecordDto {
  @ApiProperty({ description: '修正后的原始数值' })
  @IsNumber()
  rawValue: number;

  @ApiProperty({ description: '修改原因' })
  @IsString()
  @IsNotEmpty({ message: '修改原因不能为空，必须符合 ISO 50001 能源管理体系的追溯要求' })
  reason: string;
}
