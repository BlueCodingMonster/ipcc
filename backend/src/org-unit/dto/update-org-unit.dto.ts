import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsInt, IsOptional, IsString } from 'class-validator';
import { OrgLevel, GridRegion } from '@prisma/client';

export class UpdateOrgUnitDto {
  @ApiPropertyOptional({ description: '组织名称' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ description: '组织编码 (企业内唯一)' })
  @IsOptional()
  @IsString()
  code?: string;

  @ApiPropertyOptional({ description: '组织层级', enum: OrgLevel })
  @IsOptional()
  @IsEnum(OrgLevel)
  level?: OrgLevel;

  @ApiPropertyOptional({ description: '所属电网区域', enum: GridRegion })
  @IsOptional()
  @IsEnum(GridRegion)
  region?: GridRegion;

  @ApiPropertyOptional({ description: '能源管理负责人' })
  @IsOptional()
  @IsString()
  energyManager?: string;

  @ApiPropertyOptional({ description: '排序号' })
  @IsOptional()
  @IsInt()
  sortOrder?: number;

  @ApiPropertyOptional({ description: '是否启用' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
