import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEnergyTypeDto } from './dto/create-energy-type.dto';
import { UpdateEnergyTypeDto } from './dto/update-energy-type.dto';

@Injectable()
export class EnergyTypeService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.energyType.findMany({
      include: {
        unitConversions: {
          where: { isActive: true },
        },
      },
      orderBy: { sortOrder: 'asc' },
    });
  }

  async findOne(id: string) {
    const energyType = await this.prisma.energyType.findUnique({ where: { id } });
    if (!energyType) {
      throw new NotFoundException(`未找到ID为 ${id} 的能源品类`);
    }
    return energyType;
  }

  async create(dto: CreateEnergyTypeDto) {
    // 检查 code 是否已存在
    const existing = await this.prisma.energyType.findUnique({ where: { code: dto.code } });
    if (existing) {
      throw new BadRequestException(`能源品类编码 ${dto.code} 已存在`);
    }

    return this.prisma.energyType.create({
      data: dto,
    });
  }

  async update(id: string, dto: UpdateEnergyTypeDto) {
    const energyType = await this.prisma.energyType.findUnique({ where: { id } });
    if (!energyType) {
      throw new NotFoundException(`未找到ID为 ${id} 的能源品类`);
    }

    return this.prisma.energyType.update({
      where: { id },
      data: dto,
    });
  }

  async remove(id: string) {
    const energyType = await this.prisma.energyType.findUnique({ where: { id } });
    if (!energyType) {
      throw new NotFoundException(`未找到ID为 ${id} 的能源品类`);
    }

    // 检查是否关联了计量点
    const linkedPoints = await this.prisma.measurePoint.count({ where: { energyTypeId: id } });
    if (linkedPoints > 0) {
      throw new BadRequestException('无法删除该能源品类，因为它已关联了计量点');
    }

    // 检查是否关联了能耗数据记录
    const linkedRecords = await this.prisma.energyRecord.count({ where: { energyTypeId: id } });
    if (linkedRecords > 0) {
      throw new BadRequestException('无法删除该能源品类，因为它已有相关的用能记录');
    }

    return this.prisma.energyType.delete({ where: { id } });
  }
}
