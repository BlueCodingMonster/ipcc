import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsNumber, IsOptional, IsString } from 'class-validator';

export class UpdateEnergyTypeDto {
  @ApiPropertyOptional({ description: '能源品类名称 (如 电力, 天然气)' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ description: '标准计量单位 (如 kWh, m³)' })
  @IsOptional()
  @IsString()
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
