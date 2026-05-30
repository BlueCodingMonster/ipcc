# 审计日志全链路接入方案

> 解决当前 `AuditService.log()` 从未被业务代码调用的问题，使所有关键操作自动写入 AuditLog 表。

## 1. 问题现状

| 项目 | 状态 |
|------|------|
| AuditLog 数据模型 | ✅ 已存在（[schema.prisma:L509-522](file:///d:/workspace-ai/ipcc/backend/prisma/schema.prisma#L509-L522)） |
| AuditService.log() 方法 | ✅ 已实现（[audit.service.ts:L8-18](file:///d:/workspace-ai/ipcc/backend/src/audit/audit.service.ts#L8-L18)） |
| 前端审计日志查询页面 | ✅ 已实现（[Audit/index.tsx](file:///d:/workspace-ai/ipcc/frontend/src/pages/System/Audit/index.tsx)） |
| **业务代码调用** | ❌ **零调用** — 所有现存日志均来自种子脚本硬编码 |

## 2. 设计决策

> [!IMPORTANT]
> **方案选型：NestJS 全局拦截器（AuditInterceptor）** vs 逐模块手工注入
>
> 逐模块注入需要修改 13 个 module.ts + 13 个 service.ts，每个写方法逐一添加 `auditService.log()` 调用，代码侵入性高、遗漏风险大。
>
> 全局拦截器方案：创建一个 `AuditInterceptor`，自动拦截所有 `POST/PUT/PATCH/DELETE` 请求，在请求成功返回后统一写入审计日志。**零侵入**、**零遗漏**、后续新增模块自动覆盖。

### 方案对比

| 维度 | 全局拦截器 | 逐模块注入 |
|------|-----------|-----------|
| 修改文件数 | 3 个新文件 | ~26 个文件 |
| 代码侵入 | 零侵入 | 每个 service 都要改 |
| 遗漏风险 | 无 | 高 |
| 新模块自动覆盖 | ✅ | ❌ 需手动加 |
| 日志粒度 | HTTP 请求级 | 业务方法级 |
| 可记录请求 IP | ✅ | 需额外传参 |

## 3. 实施方案

### 3.1 创建 AuditInterceptor（全局拦截器）

#### [NEW] [audit.interceptor.ts](file:///d:/workspace-ai/ipcc/backend/src/audit/audit.interceptor.ts)

拦截器核心逻辑：

```typescript
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  intercept(context, next) {
    const req = context.switchToHttp().getRequest();
    const method = req.method;  // POST/PUT/DELETE
    
    // 只拦截写操作
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      return next.handle();
    }
    
    // 从路由 path 推导 resource 和 action
    const resource = extractResource(req.path);  // e.g., '/api/users' → 'User'
    const action = mapHttpMethodToAction(method); // POST→CREATE, PUT→UPDATE, DELETE→DELETE
    const user = req.user; // 来自 JWT Guard
    
    return next.handle().pipe(
      tap((responseData) => {
        // 请求成功后异步写入审计日志（不阻塞响应）
        this.auditService.log({
          userId: user.id,
          username: user.username,
          action,
          resource,
          resourceId: extractResourceId(req.params, responseData),
          details: { body: sanitize(req.body), params: req.params },
          ipAddress: req.ip,
        }).catch(() => {}); // 审计失败不影响业务
      }),
    );
  }
}
```

**路由 → 资源映射表**：

| 路由前缀 | 资源名称 | 示例操作 |
|----------|---------|---------|
| `/users` | User | 创建/更新/删除用户 |
| `/energy-records` | EnergyRecord | 录入/修正/审核/作废 |
| `/alert-rules` | AlertRule | 创建/更新/删除预警规则 |
| `/alert-records` | AlertRecord | 处理预警 |
| `/org-units` | OrgUnit | 创建/更新/删除组织 |
| `/measure-points` | MeasurePoint | 创建/更新/删除计量点 |
| `/energy-types` | EnergyType | 创建/更新/删除能源品类 |
| `/unit-conversions` | UnitConversion | 创建/更新/删除单位换算 |
| `/equipment` | Equipment | 创建/更新/删除设备 |
| `/energy-targets` | EnergyTarget | 创建/更新/删除节能目标 |
| `/production-values` | ProductionValue | 创建/更新/删除产值 |
| `/carbon-factors` | CarbonFactor | 创建/更新/删除碳排因子 |
| `/company` | Company | 更新企业信息 |
| `/instruments` | Instrument | 创建/更新/删除仪表配置 |
| `/exchange/import` | ExcelImport | 批量导入 |

**敏感字段脱敏**：`body` 中的 `password`、`passwordHash` 等字段自动移除，不写入日志。

---

### 3.2 登录操作单独处理

登录接口 (`POST /auth/login`) 在 JWT Guard 之前执行，此时 `req.user` 尚不存在，因此全局拦截器无法获取用户信息。需要在 `AuthService.login()` 成功后 **单独调用** `AuditService.log()`。

#### [MODIFY] [auth.module.ts](file:///d:/workspace-ai/ipcc/backend/src/auth/auth.module.ts)

- 导入 `AuditModule`

#### [MODIFY] [auth.service.ts](file:///d:/workspace-ai/ipcc/backend/src/auth/auth.service.ts)

- 注入 `AuditService`
- 在 `login()` 成功后调用 `this.auditService.log({ action: 'LOGIN', resource: 'Auth', ... })`

---

### 3.3 注册全局拦截器

#### [MODIFY] [audit.module.ts](file:///d:/workspace-ai/ipcc/backend/src/audit/audit.module.ts)

- 注册 `AuditInterceptor` 为全局拦截器（`APP_INTERCEPTOR`）

---

### 3.4 排除规则

以下请求 **不记录** 审计日志：

| 排除场景 | 原因 |
|---------|------|
| `POST /auth/login` | 由 AuthService 单独处理 |
| `POST /instruments/readings` | 自动采集数据，频率过高 |
| 所有 `GET` 请求 | 只读操作 |
| 无 `req.user` 的请求 | 未认证请求（拦截器兜底） |

---

## 4. 涉及文件清单

| 操作 | 文件 | 变更说明 |
|------|------|---------|
| **NEW** | `backend/src/audit/audit.interceptor.ts` | 全局审计拦截器，核心实现 |
| **MODIFY** | `backend/src/audit/audit.module.ts` | 注册 `AuditInterceptor` 为 `APP_INTERCEPTOR` |
| **MODIFY** | `backend/src/auth/auth.module.ts` | 导入 `AuditModule` |
| **MODIFY** | `backend/src/auth/auth.service.ts` | 注入 `AuditService`，登录成功后写审计日志 |

> 仅需修改 **4 个文件**（1 新建 + 3 修改），即可覆盖全部 13 个业务模块的写操作。

---

## 5. 覆盖的操作类型（对照设计文档）

对照 [角色权限划分.md:L121-134](file:///d:/workspace-ai/ipcc/docs/design/角色权限划分.md#L121-L134) 的审计要求：

| 操作类型 | 设计要求 | 本方案覆盖 |
|---------|---------|-----------|
| 用户登录/登出 | 时间、IP、用户账号 | ✅ 登录写入 AuditLog（AuthService 单独处理） |
| 数据录入 | 操作人、时间、计量点、数据值 | ✅ 拦截 `POST /energy-records` |
| 数据修正 | 操作人、原值、新值 | ✅ 拦截 `PUT /energy-records/:id/correct` |
| 数据审核 | 审核人、时间、结论 | ✅ 拦截 `PUT /energy-records/:id/audit` |
| 预警处理 | 处理人、时间、结果 | ✅ 拦截 `PUT /alert-records/:id/handle` |
| 主数据变更 | 操作人、变更对象 | ✅ 拦截所有主数据 CRUD |
| **权限变更（用户增删改）** | 操作人、被操作账号 | ✅ 拦截 `POST/PUT/DELETE /users` |

---

## 6. 验证计划

### 自动测试
1. 为 `AuditInterceptor` 编写单元测试，验证：
   - POST/PUT/DELETE 请求写入审计日志
   - GET 请求不写入
   - 排除路由不写入
   - 敏感字段脱敏
2. `npm run test` 确保所有现有测试通过

### 手工验证
1. 以 admin 登录 → 查看审计日志应出现 `LOGIN` 记录
2. 新建一个 test 用户 → 查看审计日志应出现 `CREATE User` 记录
3. 修改用户信息 → 查看审计日志应出现 `UPDATE User` 记录
4. 录入能耗数据 → 查看审计日志应出现 `CREATE EnergyRecord` 记录
5. `tsc --noEmit` 零错误

---

## 附录：修订记录

| 版本 | 日期 | 修订内容 | 修订原因 |
|------|------|---------|---------|
| v1.0 | 2026-05-29 | 初稿：审计日志全链路接入方案 | 发现 AuditService.log() 未被任何业务代码调用 |
