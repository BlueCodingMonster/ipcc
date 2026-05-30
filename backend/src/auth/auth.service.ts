import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { LoginDto } from './dto/login.dto';
import * as bcrypt from 'bcrypt';

export interface JwtPayload { sub: string; username: string; roles: string[]; }
export interface AuthUser { id: string; username: string; realName: string; roles: string[]; }

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly auditService: AuditService,
  ) {}

  async login(dto: LoginDto, ipAddress?: string) {
    const user = await this.prisma.user.findUnique({
      where: { username: dto.username },
      include: { roles: true },
    });
    if (!user || !user.isActive) throw new UnauthorizedException('用户名或密码错误');
    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('用户名或密码错误');
    await this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    const roles = user.roles.map((r) => r.roleCode);
    const payload: JwtPayload = { sub: user.id, username: user.username, roles };
    const token = this.jwtService.sign(payload);
    const expiresIn = this.config.get<string>('JWT_EXPIRES_IN') || '7d';

    // 登录成功后写入审计日志（异步，不阻塞响应）
    this.auditService
      .log({
        userId: user.id,
        username: user.username,
        action: 'LOGIN',
        resource: 'Auth',
        details: { realName: user.realName, roles },
        ipAddress,
      })
      .catch((err) => {
        console.warn('[AuthService] 登录审计日志写入失败:', err?.message);
      });

    return { token, expiresIn, user: { id: user.id, username: user.username, realName: user.realName, email: user.email, roles } };
  }

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { roles: { include: { orgScope: { select: { id: true, name: true, level: true } } } } },
    });
    if (!user) throw new UnauthorizedException('用户不存在');
    return {
      id: user.id, username: user.username, realName: user.realName,
      email: user.email, phone: user.phone, isActive: user.isActive,
      lastLoginAt: user.lastLoginAt,
      roles: user.roles.map((r) => ({ roleCode: r.roleCode, orgScope: r.orgScope })),
    };
  }
}

