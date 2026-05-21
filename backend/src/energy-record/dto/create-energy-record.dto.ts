import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNumber, IsOptional, IsString } from 'class-validator';
import { PeriodType } from '@prisma/client';

export class CreateEnergyRecordDto {
  @ApiProperty({ description: '所属计量点ID' })
  @IsString()
  measurePointId: string;

  @ApiProperty({ description: '周期类型', enum: PeriodType })
  @IsEnum(PeriodType)
  periodType: PeriodType;

  @ApiProperty({ description: '统计周期：日(YYYY-MM-DD)、月(YYYY-MM)、年(YYYY)' })
  @IsString()
  period: string;

  @ApiProperty({ description: '原始录入数值（基于计量点配置的录入单位）' })
  @IsNumber()
  rawValue: number;

  @ApiPropertyOptional({ description: '备注说明' })
  @IsOptional()
  @IsString()
  remarks?: string;
}
