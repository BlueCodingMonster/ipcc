import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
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
  ) {}

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { username: dto.username },
      include: { roles: true },
    });
    if (!user || !user.isActive) throw new UnauthorizedException('Invalid credentials');
    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Invalid credentials');
    await this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    const roles = user.roles.map((r) => r.roleCode);
    const payload: JwtPayload = { sub: user.id, username: user.username, roles };
    const token = this.jwtService.sign(payload);
    const expiresIn = this.config.get<string>('JWT_EXPIRES_IN') || '7d';
    return { token, expiresIn, user: { id: user.id, username: user.username, realName: user.realName, email: user.email, roles } };
  }

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { roles: { include: { orgScope: { select: { id: true, name: true, level: true } } } } },
    });
    if (!user) throw new UnauthorizedException('User not found');
    return {
      id: user.id, username: user.username, realName: user.realName,
      email: user.email, phone: user.phone, isActive: user.isActive,
      lastLoginAt: user.lastLoginAt,
      roles: user.roles.map((r) => ({ roleCode: r.roleCode, orgScope: r.orgScope })),
    };
  }
}
