import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { EnergyCategory } from '@prisma/client';

export class UpdateEnergyTypeDto {
  @ApiPropertyOptional({
    description: '能源品类名称 (如 电力, 天然气)',
    maxLength: 50,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  name?: string;

  @ApiPropertyOptional({ description: '能源品类分类', enum: EnergyCategory })
  @IsOptional()
  @IsEnum(EnergyCategory)
  category?: EnergyCategory;

  @ApiPropertyOptional({
    description: '标准计量单位 (如 kWh, m³)',
    maxLength: 20,
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  standardUnit?: string;

  @ApiPropertyOptional({ description: '折标煤系数参考值 (kgce/单位)' })
  @IsOptional()
  @IsNumber()
  tceFactorRef?: number;

  @ApiPropertyOptional({ description: '是否启用' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ description: '排序号' })
  @IsOptional()
  @IsInt()
  sortOrder?: number;
}
