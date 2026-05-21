import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsNumber, IsOptional } from 'class-validator';

export class UpdateAlertRuleDto {
  @ApiPropertyOptional({ description: '突增阈值（倍数，如 3.0 = 超过历史均值3倍触发）' })
  @IsOptional()
  @IsNumber()
  thresholdIncrease?: number;

  @ApiPropertyOptional({ description: '突降阈值（比例，如 0.2 = 低于历史均值20%触发）' })
  @IsOptional()
  @IsNumber()
  thresholdDecrease?: number;

  @ApiPropertyOptional({ description: '是否启用规则' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
