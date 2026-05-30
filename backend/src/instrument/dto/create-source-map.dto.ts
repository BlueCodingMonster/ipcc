import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateSourceMapDto {
  @ApiProperty({ description: '系统内部计量点 ID', example: 'cuid-measure-point-id' })
  @IsNotEmpty({ message: '计量点 ID 不能为空' })
  @IsString({ message: '计量点 ID 必须是字符串' })
  measurePointId: string;

  @ApiProperty({ description: '外部仪表/物理表编号', example: 'METER-ELEC-01' })
  @IsNotEmpty({ message: '外部仪表编号不能为空' })
  @IsString({ message: '外部仪表编号必须是字符串' })
  @MaxLength(50, { message: '外部仪表编号长度不能超过50' })
  externalMeterId: string;
}
