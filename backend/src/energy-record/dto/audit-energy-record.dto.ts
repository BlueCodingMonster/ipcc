import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { RecordStatus } from '@prisma/client';

export class AuditEnergyRecordDto {
  @ApiProperty({ description: '审核目标状态', enum: [RecordStatus.CONFIRMED, RecordStatus.REJECTED] })
  @IsEnum([RecordStatus.CONFIRMED, RecordStatus.REJECTED])
  status: RecordStatus;

  @ApiPropertyOptional({ description: '审批意见/驳回原因' })
  @IsOptional()
  @IsString()
  remarks?: string;
}
