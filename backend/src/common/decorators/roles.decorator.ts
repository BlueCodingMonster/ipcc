/**
 * @Roles() 装饰�?- 标记接口所需的角色权�? */
import { SetMetadata } from '@nestjs/common';
import { RoleCode } from '../../../generated/prisma/enums';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: RoleCode[]) => SetMetadata(ROLES_KEY, roles);
