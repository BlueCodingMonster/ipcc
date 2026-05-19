import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class PaginationDto {
  @ApiPropertyOptional({ description: 'Page number (starts from 1)', default: 1, minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  page?: number = 1;

  @ApiPropertyOptional({ description: 'Page size', default: 20, maximum: 100 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Type(() => Number)
  pageSize?: number = 20;

  @ApiPropertyOptional({ description: 'Keyword search' })
  @IsOptional()
  @IsString()
  keyword?: string;

  get skip(): number { return ((this.page ?? 1) - 1) * (this.pageSize ?? 20); }
  get take(): number { return this.pageSize ?? 20; }
}

export interface PageResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export function toPageResult<T>(items: T[], total: number, dto: PaginationDto): PageResult<T> {
  return { items, total, page: dto.page ?? 1, pageSize: dto.pageSize ?? 20 };
}
