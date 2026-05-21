import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsNumber, IsOptional, IsString } from 'class-validator';

export class UpdateProductionValueDto {
  @ApiPropertyOptional({ description: '产值金额（万元人民币）' })
  @IsOptional()
  @IsNumber()
  value?: number;

  @ApiPropertyOptional({ description: '产品类型' })
  @IsOptional()
  @IsString()
  productType?: string;

  @ApiPropertyOptional({ description: '备注说明' })
  @IsOptional()
  @IsString()
  remarks?: string;
}
