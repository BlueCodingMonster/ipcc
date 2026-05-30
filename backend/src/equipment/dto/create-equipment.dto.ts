import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, IsNumber, IsBoolean, IsDateString, IsEnum } from 'class-validator';
import { EquipmentStatus } from '@prisma/client';

export class CreateEquipmentDto {
  @ApiProperty({ description: '所属组织单元 ID' })
  @IsString()
  @IsNotEmpty()
  orgUnitId: string;

  @ApiProperty({ description: '设备编码（组织内唯一）' })
  @IsString()
  @IsNotEmpty()
  code: string;

  @ApiProperty({ description: '设备名称' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ description: '设备类型', example: '空压机' })
  @IsString()
  @IsNotEmpty()
  equipmentType: string;

  @ApiPropertyOptional({ description: '设备运行状态', enum: EquipmentStatus, default: EquipmentStatus.RUNNING })
  @IsOptional()
  @IsEnum(EquipmentStatus)
  status?: EquipmentStatus;

  @ApiPropertyOptional({ description: '额定功率（kW）' })
  @IsOptional()
  @IsNumber()
  ratedPower?: number;

  @ApiPropertyOptional({ description: '安装日期' })
  @IsOptional()
  @IsDateString()
  installDate?: string;

  @ApiPropertyOptional({ description: '是否启用', default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ description: '备注' })
  @IsOptional()
  @IsString()
  remarks?: string;
}
