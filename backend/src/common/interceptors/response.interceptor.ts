/**
 * ResponseInterceptor - 统一成功响应格式
 * 将所�?Controller 的返回值包装为标准格式�? * { code: 0, message: 'success', data: <original_response> }
 */
import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { SKIP_RESPONSE_WRAPPER } from '../decorators/skip-response-wrapper.decorator';

export interface ApiResponse<T> {
  code: number;
  message: string;
  data: T;
}

@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<T, ApiResponse<T> | T> {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler<T>): Observable<ApiResponse<T> | T> {
    const skip = this.reflector.get<boolean>(SKIP_RESPONSE_WRAPPER, context.getHandler());
    if (skip) {
      return next.handle();
    }
    return next.handle().pipe(
      map((data) => ({
        code: 0,
        message: 'success',
        data,
      })),
    );
  }
}
