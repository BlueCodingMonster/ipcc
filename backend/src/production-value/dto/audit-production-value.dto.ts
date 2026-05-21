import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { RecordStatus } from '@prisma/client';

export class AuditProductionValueDto {
  @ApiProperty({ description: '审核结果：CONFIRMED(通过) / REJECTED(驳回)', enum: RecordStatus })
  @IsEnum(RecordStatus)
  status: RecordStatus;

  @ApiPropertyOptional({ description: '审核批注说明' })
  @IsOptional()
  @IsString()
  remarks?: string;
}
