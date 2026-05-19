/**
 * @Public() 装饰�?- 标记接口为公开路由，跳�?JWT 鉴权
 */
import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
