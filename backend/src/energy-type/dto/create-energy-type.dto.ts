import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsNumber, IsOptional, IsString, IsNotEmpty } from 'class-validator';

export class CreateEnergyTypeDto {
  @ApiProperty({ description: '能源品类唯一编码 (如 ELEC, GAS)' })
  @IsString()
  @IsNotEmpty()
  code: string;

  @ApiProperty({ description: '能源品类名称 (如 电力, 天然气)' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ description: '标准计量单位 (如 kWh, m³)' })
  @IsString()
  @IsNotEmpty()
  standardUnit: string;

  @ApiProperty({ description: '折标煤系数参考值 (kgce/单位)' })
  @IsNumber()
  tceFactorRef: number;

  @ApiPropertyOptional({ description: '排序号' })
  @IsOptional()
  @IsInt()
  sortOrder?: number;
}
