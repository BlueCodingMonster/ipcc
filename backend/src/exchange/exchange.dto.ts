import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString } from 'class-validator';
import { PeriodType } from '@prisma/client';

export class ImportEnergyRecordsDto {
  @ApiPropertyOptional({ enum: ['OVERWRITE', 'SKIP'], default: 'SKIP' })
  @IsOptional()
  @IsIn(['OVERWRITE', 'SKIP'])
  conflictStrategy?: 'OVERWRITE' | 'SKIP' = 'SKIP';
}

export class ExportEnergyRecordsDto {
  @ApiPropertyOptional({ description: 'Organization unit ID' })
  @IsOptional()
  @IsString()
  orgUnitId?: string;

  @ApiPropertyOptional({ description: 'Energy type ID' })
  @IsOptional()
  @IsString()
  energyTypeId?: string;

  @ApiPropertyOptional({ enum: PeriodType })
  @IsOptional()
  periodType?: PeriodType;

  @ApiPropertyOptional({ description: 'Period value (YYYY-MM or YYYY-MM-DD)' })
  @IsOptional()
  @IsString()
  period?: string;
}
