# 审计日志全链路接入 — 任务清单

- [x] **Step 1: 创建 AuditInterceptor 全局拦截器**
  - [x] 新建 `backend/src/audit/audit.interceptor.ts`
  - [x] 实现路由→资源映射（15 个路由前缀）
  - [x] 实现 HTTP Method→Action 映射（POST/PUT/PATCH/DELETE）
  - [x] 实现子操作识别（audit/correct/handle/void/import/export）
  - [x] 实现敏感字段脱敏（password/passwordHash/token/secret）
  - [x] 实现排除路由规则（login/instrument readings）

- [x] **Step 2: 注册全局拦截器**
  - [x] 修改 `backend/src/audit/audit.module.ts`，注册 `APP_INTERCEPTOR`

- [x] **Step 3: Auth 模块登录审计**
  - [x] 修改 `backend/src/auth/auth.module.ts`，导入 `AuditModule`
  - [x] 修改 `backend/src/auth/auth.service.ts`，注入 `AuditService`，登录成功后写审计日志
  - [x] 修改 `backend/src/auth/auth.controller.ts`，传递客户端 IP
  - [x] 修复 `backend/src/auth/auth.service.spec.ts`，添加 AuditService mock

- [/] **Step 4: 验证**
  - [x] `tsc --noEmit` 零错误 ✅
  - [/] `npm run test` — 运行中
  - [ ] 手工验证：登录 → 审计日志出现 LOGIN 记录
  - [ ] 手工验证：新建用户 → 审计日志出现 CREATE User 记录
