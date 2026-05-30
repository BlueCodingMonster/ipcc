import { Injectable, CanActivate, ExecutionContext, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import * as crypto from 'crypto';

@Injectable()
export class CollectTokenGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers['authorization'];
    if (!authHeader) {
      throw new UnauthorizedException('缺少 Authorization 请求头');
    }

    const [type, token] = authHeader.split(' ');
    if (type !== 'Bearer' || !token) {
      throw new UnauthorizedException('Authorization 格式必须为 Bearer <Token>');
    }

    // 1. 如果是常规 JWT（包含点号 "."）
    if (token.includes('.')) {
      try {
        const payload = this.jwtService.verify(token);
        // 将用户信息注入请求，使其行为与 JwtAuthGuard 一致
        request.user = payload;
        return true;
      } catch (err) {
        throw new UnauthorizedException('JWT 鉴权失败：' + err.message);
      }
    }

    // 2. 否则，判定为物理网关的机机 Token
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const credential = await this.prisma.collectCredential.findUnique({
      where: { tokenHash, isActive: true },
      include: { source: true },
    });

    if (!credential) {
      throw new UnauthorizedException('无效或已禁用的采集凭证');
    }

    // 检查采集源启用状态
    if (!credential.source.isActive) {
      throw new ForbiddenException('该采集源已被停用，拒绝接入');
    }

    // 检查过期时间
    if (credential.expireAt && new Date(credential.expireAt) < new Date()) {
      throw new UnauthorizedException('采集凭证已过期');
    }

    // 将采集源信息注入请求对象中
    request.collectSource = credential.source;

    // 构造虚拟的 user 对象，以向下兼容已有的后端 userId 引用逻辑
    request.user = {
      userId: `collect-source-${credential.source.id}`,
      username: credential.source.name,
      roles: ['ENERGY_OFFICER'],
      orgScopeIds: [],
    };

    return true;
  }
}
