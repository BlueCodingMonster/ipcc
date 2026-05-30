import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateCompanyDto } from './dto/update-company.dto';

@Injectable()
export class CompanyService {
  constructor(private readonly prisma: PrismaService) {}

  async getFirst() {
    const company = await this.prisma.company.findFirst();
    if (!company) {
      throw new NotFoundException('未找到企业主体，请先运行数据初始化脚本');
    }
    return company;
  }

  async update(id: string, dto: UpdateCompanyDto) {
    const company = await this.prisma.company.findUnique({ where: { id } });
    if (!company) {
      throw new NotFoundException(`未找到ID为 ${id} 的企业主体`);
    }
    return this.prisma.company.update({
      where: { id },
      data: dto,
    });
  }
}
