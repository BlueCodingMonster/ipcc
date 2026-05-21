import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RoleCode } from '@prisma/client';
// For demo MVP, we will use a naive hash. In production, use bcrypt.
import * as crypto from 'crypto';

@Injectable()
export class UserService {
  constructor(private readonly prisma: PrismaService) {}

  private hashPassword(password: string): string {
    return crypto.createHash('sha256').update(password).digest('hex');
  }

  // 获取所有用户及角色列表
  async getUsers() {
    return this.prisma.user.findMany({
      include: {
        roles: {
          include: {
            orgScope: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  // 创建新账号与分配权限
  async createUser(data: {
    username: string;
    realName: string;
    email?: string;
    phone?: string;
    roles?: { roleCode: RoleCode; orgScopeId: string }[];
  }) {
    const exists = await this.prisma.user.findUnique({ where: { username: data.username } });
    if (exists) {
      throw new BadRequestException('账号名称已存在，请更换！');
    }

    const defaultPassword = this.hashPassword('123456');

    return this.prisma.user.create({
      data: {
        username: data.username,
        passwordHash: defaultPassword,
        realName: data.realName,
        email: data.email,
        phone: data.phone,
        isActive: true,
        roles: {
          create: data.roles ? data.roles.map(r => ({
            roleCode: r.roleCode,
            orgScopeId: r.orgScopeId,
          })) : [],
        },
      },
    });
  }

  // 更新用户信息与重置权限
  async updateUser(id: string, data: {
    realName?: string;
    email?: string;
    phone?: string;
    isActive?: boolean;
    roles?: { roleCode: RoleCode; orgScopeId: string }[];
  }) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('找不到该用户');

    // 如果传入了新的 roles 数组，则全量替换（先删后增）
    if (data.roles) {
      await this.prisma.userRole.deleteMany({ where: { userId: id } });
      await this.prisma.userRole.createMany({
        data: data.roles.map(r => ({
          userId: id,
          roleCode: r.roleCode,
          orgScopeId: r.orgScopeId,
        }))
      });
    }

    return this.prisma.user.update({
      where: { id },
      data: {
        realName: data.realName,
        email: data.email,
        phone: data.phone,
        isActive: data.isActive,
        updatedAt: new Date(),
      },
    });
  }

  // 删除用户
  async deleteUser(id: string) {
    await this.prisma.userRole.deleteMany({ where: { userId: id } });
    return this.prisma.user.delete({ where: { id } });
  }
}
