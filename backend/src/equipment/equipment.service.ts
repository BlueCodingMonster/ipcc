import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEquipmentDto } from './dto/create-equipment.dto';
import { UpdateEquipmentDto } from './dto/update-equipment.dto';

@Injectable()
export class EquipmentService {
  constructor(private readonly prisma: PrismaService) {}

  async findByOrgUnit(orgUnitId: string, orgScopeIds?: string[]) {
    if (orgScopeIds && orgScopeIds.length > 0 && !orgScopeIds.includes(orgUnitId)) {
      throw new NotFoundException(`组织单元 ${orgUnitId} 不存在或无权限访问`);
    }

    const orgUnit = await this.prisma.orgUnit.findUnique({ where: { id: orgUnitId } });
    if (!orgUnit) {
      throw new NotFoundException(`组织单元 ${orgUnitId} 不存在`);
    }

    return this.prisma.equipment.findMany({
      where: { orgUnitId },
      include: { orgUnit: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(dto: CreateEquipmentDto) {
    const orgUnit = await this.prisma.orgUnit.findUnique({ where: { id: dto.orgUnitId } });
    if (!orgUnit) {
      throw new NotFoundException(`组织单元 ${dto.orgUnitId} 不存在`);
    }

    const existing = await this.prisma.equipment.findUnique({
      where: { orgUnitId_code: { orgUnitId: dto.orgUnitId, code: dto.code } },
    });
    if (existing) {
      throw new BadRequestException(`设备编码 ${dto.code} 在该组织下已存在`);
    }

    return this.prisma.equipment.create({
      data: {
        ...dto,
        installDate: dto.installDate ? new Date(dto.installDate) : null,
      },
      include: { orgUnit: { select: { id: true, name: true } } },
    });
  }

  async update(id: string, dto: UpdateEquipmentDto) {
    const equipment = await this.prisma.equipment.findUnique({ where: { id } });
    if (!equipment) {
      throw new NotFoundException(`设备 ${id} 不存在`);
    }

    return this.prisma.equipment.update({
      where: { id },
      data: {
        ...dto,
        installDate: dto.installDate ? new Date(dto.installDate) : undefined,
      },
      include: { orgUnit: { select: { id: true, name: true } } },
    });
  }

  async remove(id: string) {
    const equipment = await this.prisma.equipment.findUnique({ where: { id } });
    if (!equipment) {
      throw new NotFoundException(`设备 ${id} 不存在`);
    }

    return this.prisma.equipment.delete({ where: { id } });
  }
}
