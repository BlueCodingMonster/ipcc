import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOrgUnitDto } from './dto/create-org-unit.dto';
import { UpdateOrgUnitDto } from './dto/update-org-unit.dto';

@Injectable()
export class OrgUnitService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateOrgUnitDto) {
    // 1. 校验公司是否存在
    const company = await this.prisma.company.findUnique({ where: { id: dto.companyId } });
    if (!company) {
      throw new NotFoundException(`Company with ID ${dto.companyId} not found`);
    }

    // 2. 校验父级节点是否存在
    if (dto.parentId) {
      const parent = await this.prisma.orgUnit.findUnique({ where: { id: dto.parentId } });
      if (!parent) {
        throw new NotFoundException(`Parent OrgUnit with ID ${dto.parentId} not found`);
      }
    }

    // 3. 校验编码唯一性
    const existing = await this.prisma.orgUnit.findUnique({
      where: {
        companyId_code: {
          companyId: dto.companyId,
          code: dto.code,
        },
      },
    });
    if (existing) {
      throw new BadRequestException(`OrgUnit code ${dto.code} already exists in this company`);
    }

    return this.prisma.orgUnit.create({
      data: dto,
    });
  }

  async update(id: string, dto: UpdateOrgUnitDto) {
    const node = await this.prisma.orgUnit.findUnique({ where: { id } });
    if (!node) {
      throw new NotFoundException(`OrgUnit with ID ${id} not found`);
    }

    // 校验修改后的 code 唯一性
    if (dto.code && dto.code !== node.code) {
      const existing = await this.prisma.orgUnit.findUnique({
        where: {
          companyId_code: {
            companyId: node.companyId,
            code: dto.code,
          },
        },
      });
      if (existing) {
        throw new BadRequestException(`OrgUnit code ${dto.code} already exists in this company`);
      }
    }

    return this.prisma.orgUnit.update({
      where: { id },
      data: dto,
    });
  }

  async remove(id: string) {
    const node = await this.prisma.orgUnit.findUnique({
      where: { id },
      include: { children: true },
    });
    if (!node) {
      throw new NotFoundException(`OrgUnit with ID ${id} not found`);
    }

    // 如果有子节点，不允许删除
    if (node.children && node.children.length > 0) {
      throw new BadRequestException('Cannot delete OrgUnit because it has child units');
    }

    // 检查是否关联了计量点等
    const linkedPoints = await this.prisma.measurePoint.count({ where: { orgUnitId: id } });
    if (linkedPoints > 0) {
      throw new BadRequestException('Cannot delete OrgUnit because it is associated with measure points');
    }

    return this.prisma.orgUnit.delete({ where: { id } });
  }

  async getTree() {
    const allNodes = await this.prisma.orgUnit.findMany({
      orderBy: { sortOrder: 'asc' },
    });

    return this.buildTree(allNodes, null);
  }

  private buildTree(nodes: any[], parentId: string | null): any[] {
    return nodes
      .filter((node) => node.parentId === parentId)
      .map((node) => ({
        ...node,
        children: this.buildTree(nodes, node.id),
      }));
  }
}
