import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNumber, IsOptional, IsBoolean, IsEnum } from 'class-validator';
import { GridRegion } from '@prisma/client';

export class UpdateCarbonFactorDto {
  @ApiPropertyOptional({ description: '排放因子值' })
  @IsOptional()
  @IsNumber()
  factorValue?: number;

  @ApiPropertyOptional({ description: '因子单位' })
  @IsOptional()
  @IsString()
  factorUnit?: string;

  @ApiPropertyOptional({ description: '适用年份' })
  @IsOptional()
  @IsString()
  year?: string;

  @ApiPropertyOptional({ description: '区域电网', enum: GridRegion })
  @IsOptional()
  @IsEnum(GridRegion)
  region?: GridRegion;

  @ApiPropertyOptional({ description: '数据来源' })
  @IsOptional()
  @IsString()
  source?: string;

  @ApiPropertyOptional({ description: '描述说明' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: '是否启用' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
