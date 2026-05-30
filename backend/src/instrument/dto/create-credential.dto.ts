import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsOptional } from 'class-validator';

export class CreateCredentialDto {
  @ApiProperty({ description: '凭证失效截止时间', required: false, example: '2027-05-30T00:00:00.000Z' })
  @IsOptional()
  @IsDateString({}, { message: '过期时间必须是合法的 ISO 日期格式' })
  expireAt?: string;
}
