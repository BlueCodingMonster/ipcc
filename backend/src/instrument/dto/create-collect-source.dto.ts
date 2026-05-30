import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { CollectSourceType } from '@prisma/client';

export class CreateCollectSourceDto {
  @ApiProperty({ description: '采集来源名称', example: '一号车间DCS系统' })
  @IsNotEmpty({ message: '来源名称不能为空' })
  @IsString({ message: '来源名称必须是字符串' })
  @MaxLength(100, { message: '来源名称长度不能超过100' })
  name: string;

  @ApiProperty({ description: '采集类型', enum: CollectSourceType, example: CollectSourceType.REST_PUSH })
  @IsNotEmpty({ message: '采集类型不能为空' })
  @IsEnum(CollectSourceType, { message: '非法的采集类型' })
  type: CollectSourceType;

  @ApiProperty({ description: '负责人', required: false, example: '张工' })
  @IsOptional()
  @IsString({ message: '负责人必须是字符串' })
  @MaxLength(50, { message: '负责人名称长度不能超过50' })
  manager?: string;

  @ApiProperty({ description: '备注', required: false })
  @IsOptional()
  @IsString({ message: '备注必须是字符串' })
  remarks?: string;
}
