import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional, IsString, IsNotEmpty } from 'class-validator';
import { OrgLevel, GridRegion } from '@prisma/client';

export class CreateOrgUnitDto {
  @ApiProperty({ description: '所属企业 ID' })
  @IsString()
  @IsNotEmpty()
  companyId: string;

  @ApiPropertyOptional({ description: '父级组织单元 ID，顶层为 null' })
  @IsOptional()
  @IsString()
  parentId?: string;

  @ApiProperty({ description: '组织名称' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ description: '组织编码 (企业内唯一)' })
  @IsString()
  @IsNotEmpty()
  code: string;

  @ApiProperty({ description: '组织层级', enum: OrgLevel })
  @IsEnum(OrgLevel)
  level: OrgLevel;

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
}
