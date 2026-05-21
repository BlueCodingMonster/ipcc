import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNumber, IsOptional, IsString } from 'class-validator';
import { PeriodType } from '@prisma/client';

export class CreateProductionValueDto {
  @ApiProperty({ description: '所属组织单元ID' })
  @IsString()
  orgUnitId: string;

  @ApiProperty({ description: '周期类型（仅支持 MONTHLY 或 YEARLY）', enum: PeriodType })
  @IsEnum(PeriodType)
  periodType: PeriodType;

  @ApiProperty({ description: '统计周期：月(YYYY-MM)、年(YYYY)' })
  @IsString()
  period: string;

  @ApiProperty({ description: '产值金额（万元人民币）' })
  @IsNumber()
  value: number;

  @ApiPropertyOptional({ description: '产品类型' })
  @IsOptional()
  @IsString()
  productType?: string;

  @ApiPropertyOptional({ description: '备注说明' })
  @IsOptional()
  @IsString()
  remarks?: string;
}
