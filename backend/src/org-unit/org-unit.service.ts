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
      throw new NotFoundException(`未找到ID为 ${dto.companyId} 的企业主体`);
    }

    // 2. 校验父级节点是否存在
    if (dto.parentId) {
      const parent = await this.prisma.orgUnit.findUnique({ where: { id: dto.parentId } });
      if (!parent) {
        throw new NotFoundException(`未找到ID为 ${dto.parentId} 的父级组织单元`);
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
      throw new BadRequestException(`该企业下已存在编码为 ${dto.code} 的组织单元`);
    }

    return this.prisma.orgUnit.create({
      data: dto,
    });
  }

  async update(id: string, dto: UpdateOrgUnitDto) {
    const node = await this.prisma.orgUnit.findUnique({ where: { id } });
    if (!node) {
      throw new NotFoundException(`未找到ID为 ${id} 的组织单元`);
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
        throw new BadRequestException(`该企业下已存在编码为 ${dto.code} 的组织单元`);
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
      throw new NotFoundException(`未找到ID为 ${id} 的组织单元`);
    }

    // 如果有子节点，不允许删除
    if (node.children && node.children.length > 0) {
      throw new BadRequestException('无法删除该组织单元，因为它包含子级部门');
    }

    // 检查是否关联了计量点等
    const linkedPoints = await this.prisma.measurePoint.count({ where: { orgUnitId: id } });
    if (linkedPoints > 0) {
      throw new BadRequestException('无法删除该组织单元，因为它已关联了计量点');
    }

    return this.prisma.orgUnit.delete({ where: { id } });
  }

  async getTree(orgScopeIds?: string[]) {
    const allNodes = await this.prisma.orgUnit.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
    });

    if (orgScopeIds && orgScopeIds.length > 0) {
      // 找出用户拥有的数据范围内的顶层节点（其 parentId 不在 orgScopeIds 中，或者 parentId 为空）
      const topScopedNodes = allNodes.filter(
        (node) => orgScopeIds.includes(node.id) && (!node.parentId || !orgScopeIds.includes(node.parentId)),
      );

      return topScopedNodes.map((node) => ({
        ...node,
        children: this.buildTree(allNodes.filter((n) => orgScopeIds.includes(n.id)), node.id),
      }));
    }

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
