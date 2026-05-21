import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateAlertRuleDto {
  @ApiProperty({ description: '组织单元ID' })
  @IsString()
  orgUnitId: string;

  @ApiProperty({ description: '能源品类ID' })
  @IsString()
  energyTypeId: string;

  @ApiPropertyOptional({ description: '突增阈值（倍数，如 3.0 = 超过历史均值3倍触发）', default: 3.0 })
  @IsOptional()
  @IsNumber()
  thresholdIncrease?: number;

  @ApiPropertyOptional({ description: '突降阈值（比例，如 0.2 = 低于历史均值20%触发）', default: 0.2 })
  @IsOptional()
  @IsNumber()
  thresholdDecrease?: number;

  @ApiPropertyOptional({ description: '是否启用规则', default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
