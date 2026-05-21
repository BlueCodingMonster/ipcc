import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, Length } from 'class-validator';
import { GridRegion } from '@prisma/client';

export class UpdateCompanyDto {
  @ApiProperty({ description: '企业全称' })
  @IsString()
  name: string;

  @ApiPropertyOptional({ description: '企业简称' })
  @IsOptional()
  @IsString()
  shortName?: string;

  @ApiProperty({ description: '行业编码 (GB/T 4754)' })
  @IsString()
  industryCode: string;

  @ApiProperty({ description: '行业名称' })
  @IsString()
  industryName: string;

  @ApiProperty({ description: '统一社会信用代码', minLength: 18, maxLength: 18 })
  @IsString()
  @Length(18, 18)
  unifiedCode: string;

  @ApiPropertyOptional({ description: '联系人' })
  @IsOptional()
  @IsString()
  contact?: string;

  @ApiPropertyOptional({ description: '联系地址' })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiProperty({ description: '电网区域', enum: GridRegion })
  @IsEnum(GridRegion)
  gridRegion: GridRegion;
}
