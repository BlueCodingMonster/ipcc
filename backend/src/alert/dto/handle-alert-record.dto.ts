import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsString, MinLength } from 'class-validator';
import { AlertStatus } from '@prisma/client';

export class HandleAlertRecordDto {
  @ApiProperty({ description: '更新告警状态 (HANDLING 或 CLOSED)', enum: AlertStatus })
  @IsEnum(AlertStatus)
  status: AlertStatus;

  @ApiProperty({ description: '处理意见/排查日志' })
  @IsString()
  @MinLength(2, { message: '处理意见不能少于2个字符' })
  handleNote: string;
}
