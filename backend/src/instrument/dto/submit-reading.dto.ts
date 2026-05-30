import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsNumber, IsOptional, IsDateString } from 'class-validator';

export class SubmitReadingDto {
  @ApiProperty({ description: '仪表编号（对应 MeasurePoint.meterId）' })
  @IsString()
  @IsNotEmpty()
  meterId: string;

  @ApiProperty({ description: '仪表读数原始值（录入单位）' })
  @IsNumber()
  rawValue: number;

  @ApiProperty({ description: '采集时间戳' })
  @IsDateString()
  timestamp: string;

  @ApiPropertyOptional({ description: '上报单位（若与系统不一致，将自动换算）' })
  @IsOptional()
  @IsString()
  rawUnit?: string;

  @ApiPropertyOptional({ description: '备注' })
  @IsOptional()
  @IsString()
  remarks?: string;
}
