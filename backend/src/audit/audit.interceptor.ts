/**
 * AuditInterceptor — 全局审计日志拦截器
 *
 * 自动拦截所有 POST/PUT/PATCH/DELETE 请求，在请求成功返回后
 * 异步写入 AuditLog 表。零侵入、零遗漏，新增模块自动覆盖。
 *
 * 排除规则：
 *   - GET 请求（只读操作）
 *   - POST /auth/login（由 AuthService 单独处理）
 *   - POST /instrument/reading（自动采集，频率过高）
 *   - 无 req.user 的请求（未认证）
 */
import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { AuditService } from './audit.service';

/** HTTP Method → AuditLog action 映射 */
const METHOD_ACTION_MAP: Record<string, string> = {
  POST: 'CREATE',
  PUT: 'UPDATE',
  PATCH: 'UPDATE',
  DELETE: 'DELETE',
};

/**
 * 路由前缀 → 资源名称映射表
 * key 为去掉 /api 前缀后的第一段路径（小写）
 */
const ROUTE_RESOURCE_MAP: Record<string, string> = {
  users: 'User',
  'energy-records': 'EnergyRecord',
  'alert-rules': 'AlertRule',
  'alert-records': 'AlertRecord',
  'org-units': 'OrgUnit',
  'measure-points': 'MeasurePoint',
  'energy-types': 'EnergyType',
  'unit-conversions': 'UnitConversion',
  equipment: 'Equipment',
  'energy-targets': 'EnergyTarget',
  'production-values': 'ProductionValue',
  carbon: 'CarbonFactor',
  companies: 'Company',
  instrument: 'Instrument',
  exchange: 'ExcelImport',
  auth: 'Auth',
};

/** 需要排除审计日志的路由模式（前缀匹配） */
const EXCLUDED_ROUTES = [
  '/auth/login', // 登录由 AuthService 单独处理
  '/instrument/reading', // 自动采集数据，频率过高
];

/** 需要从 details 中移除的敏感字段 */
const SENSITIVE_FIELDS = ['password', 'passwordHash', 'token', 'secret'];

/**
 * 对请求体进行脱敏处理，移除敏感字段
 */
function sanitizeBody(body: any): any {
  if (!body || typeof body !== 'object') return body;

  const sanitized = { ...body };
  for (const field of SENSITIVE_FIELDS) {
    if (field in sanitized) {
      sanitized[field] = '***';
    }
  }
  return sanitized;
}

/**
 * 从路由路径中提取资源名称
 * 例如: '/api/users' → 'User', '/energy-records/xxx/audit' → 'EnergyRecord'
 */
function extractResource(path: string): string {
  // 去掉 /api 前缀
  const cleanPath = path.replace(/^\/api\//, '/').replace(/^\//, '');
  // 取第一段路径
  const firstSegment = cleanPath.split('/')[0];
  return ROUTE_RESOURCE_MAP[firstSegment] || firstSegment || 'Unknown';
}

/**
 * 从路由路径中提取子操作（如 /audit, /correct, /handle 等）
 * 这些子路径代表特殊的业务操作，需要覆盖默认的 HTTP Method 映射
 */
function extractSubAction(path: string): string | null {
  const subActionMap: Record<string, string> = {
    audit: 'AUDIT',
    correct: 'CORRECT',
    handle: 'HANDLE',
    void: 'VOID',
    import: 'IMPORT',
    export: 'EXPORT',
  };

  const segments = path
    .replace(/^\/api\//, '/')
    .replace(/^\//, '')
    .split('/');
  // 检查最后一个非 ID 段（跳过 UUID/CUID 格式的 ID）
  const lastSegment = segments[segments.length - 1];
  if (lastSegment && subActionMap[lastSegment]) {
    return subActionMap[lastSegment];
  }
  return null;
}

/**
 * 从请求参数或响应数据中提取资源 ID
 */
function extractResourceId(params: any, responseData: any): string | undefined {
  // 优先从 URL params 中取 id
  if (params?.id) return String(params.id);
  // 其次从响应数据中取 id（适用于 CREATE 操作返回新创建的实体）
  if (responseData?.id) return String(responseData.id);
  // 兼容 ResponseInterceptor 包装后的标准响应：{ code, message, data }
  if (responseData?.data?.id) return String(responseData.data.id);
  return undefined;
}

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private readonly auditService: AuditService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const req = context.switchToHttp().getRequest();
    const method: string = req.method?.toUpperCase();

    // 只拦截写操作
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      return next.handle();
    }

    // 获取请求路径（去掉全局前缀）
    const path: string = req.url?.split('?')[0] || '';

    // 排除特定路由
    const normalizedPath = path.replace(/^\/api/, '');
    if (
      EXCLUDED_ROUTES.some((excluded) => normalizedPath.startsWith(excluded))
    ) {
      return next.handle();
    }

    // 无认证用户则跳过（未登录请求不记录）
    const user = req.user;
    if (!user?.id || !user?.username) {
      return next.handle();
    }

    const resource = extractResource(path);
    const subAction = extractSubAction(path);
    const action = subAction || METHOD_ACTION_MAP[method] || method;

    return next.handle().pipe(
      tap((responseData) => {
        // 请求成功后异步写入审计日志（不阻塞响应）
        const resourceId = extractResourceId(req.params, responseData);

        this.auditService
          .log({
            userId: user.id,
            username: user.username,
            action,
            resource,
            resourceId,
            details: {
              method,
              path: normalizedPath,
              body: sanitizeBody(req.body),
              params: req.params,
            },
            ipAddress: req.ip || req.headers?.['x-forwarded-for'] || '',
          })
          .catch((err) => {
            // 审计日志写入失败不应影响业务流程，仅打印警告
            console.warn('[AuditInterceptor] 审计日志写入失败:', err?.message);
          });
      }),
    );
  }
}
