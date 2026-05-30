import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNumber, IsOptional, IsBoolean, IsEnum } from 'class-validator';
import { GridRegion } from '@prisma/client';

export class CreateCarbonFactorDto {
  @ApiProperty({ description: '能源品类 ID' })
  @IsString()
  energyTypeId: string;

  @ApiProperty({ description: '排放因子值（kgCO2 per standard unit）' })
  @IsNumber()
  factorValue: number;

  @ApiProperty({ description: '因子单位', example: 'kgCO2/kWh' })
  @IsString()
  factorUnit: string;

  @ApiProperty({ description: '适用年份', example: '2025' })
  @IsString()
  year: string;

  @ApiPropertyOptional({ description: '区域电网', enum: GridRegion })
  @IsOptional()
  @IsEnum(GridRegion)
  region?: GridRegion;

  @ApiProperty({ description: '数据来源', example: '国家发改委' })
  @IsString()
  source: string;

  @ApiPropertyOptional({ description: '描述说明' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: '是否启用', default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
