import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsNotEmpty,
  MaxLength,
} from 'class-validator';
import { EnergyCategory } from '@prisma/client';

export class CreateEnergyTypeDto {
  @ApiProperty({
    description: '能源品类唯一编码 (如 ELEC, GAS)',
    maxLength: 20,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  code: string;

  @ApiProperty({ description: '能源品类名称 (如 电力, 天然气)', maxLength: 50 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  name: string;

  @ApiPropertyOptional({
    description: '能源品类分类',
    enum: EnergyCategory,
    default: EnergyCategory.OTHER,
  })
  @IsOptional()
  @IsEnum(EnergyCategory)
  category?: EnergyCategory;

  @ApiProperty({ description: '标准计量单位 (如 kWh, m³)', maxLength: 20 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  standardUnit: string;

  @ApiProperty({ description: '折标煤系数参考值 (kgce/单位)' })
  @IsNumber()
  tceFactorRef: number;

  @ApiPropertyOptional({ description: '排序号' })
  @IsOptional()
  @IsInt()
  sortOrder?: number;
}
