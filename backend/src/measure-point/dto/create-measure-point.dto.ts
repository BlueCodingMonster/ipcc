import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsOptional, IsString } from 'class-validator';
import { DataSource, CollectCycle } from '@prisma/client';

export class CreateMeasurePointDto {
  @ApiProperty({ description: '所属组织单元ID' })
  @IsString()
  orgUnitId: string;

  @ApiProperty({ description: '能源品类ID' })
  @IsString()
  energyTypeId: string;

  @ApiProperty({ description: '录入单位换算ID' })
  @IsString()
  inputUnitId: string;

  @ApiProperty({ description: '唯一编码' })
  @IsString()
  code: string;

  @ApiProperty({ description: '名称' })
  @IsString()
  name: string;

  @ApiProperty({ description: '是否为主计量表', default: false })
  @IsBoolean()
  isMainMeter: boolean;

  @ApiProperty({ description: '数据来源', enum: DataSource })
  @IsEnum(DataSource)
  dataSource: DataSource;

  @ApiProperty({ description: '采集周期', enum: CollectCycle })
  @IsEnum(CollectCycle)
  collectCycle: CollectCycle;

  @ApiPropertyOptional({ description: '仪表表号' })
  @IsOptional()
  @IsString()
  meterId?: string;

  @ApiPropertyOptional({ description: '安装日期' })
  @IsOptional()
  @IsString() // 支持字符串类型的 ISO 日期
  installDate?: string;

  @ApiPropertyOptional({ description: '是否启用', default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ description: '备注' })
  @IsOptional()
  @IsString()
  remarks?: string;
}
