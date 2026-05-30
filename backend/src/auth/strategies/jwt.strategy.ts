import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../prisma/prisma.service';
import { RoleCode } from '@prisma/client';

export interface JwtPayload { sub: string; username: string; roles: string[]; }
export interface AuthUser { id: string; username: string; realName: string; roles: string[]; orgScopeIds: string[]; }

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly config: ConfigService, private readonly prisma: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get<string>('JWT_SECRET') || 'default-secret',
    });
  }

  async validate(payload: JwtPayload): Promise<AuthUser> {
    const user = await this.prisma.user.findUnique({ where: { id: payload.sub }, include: { roles: true } });
    if (!user || !user.isActive) throw new UnauthorizedException('用户不存在或已被禁用');

    const roles = user.roles.map((r) => r.roleCode as string);
    const isAdmin = roles.includes(RoleCode.ADMIN);

    let orgScopeIds: string[] = [];
    if (!isAdmin) {
      const orgScopeIdSet = new Set<string>();
      const allUnits = await this.prisma.orgUnit.findMany({ select: { id: true, parentId: true } });

      const getDescendants = (id: string): string[] => {
        const children = allUnits.filter((u) => u.parentId === id);
        return [id, ...children.flatMap((c) => getDescendants(c.id))];
      };

      for (const role of user.roles) {
        if (role.orgScopeId) {
          const ids = getDescendants(role.orgScopeId);
          ids.forEach((id) => orgScopeIdSet.add(id));
        }
      }
      orgScopeIds = Array.from(orgScopeIdSet);
    }

    return { id: user.id, username: user.username, realName: user.realName, roles, orgScopeIds };
  }
}
