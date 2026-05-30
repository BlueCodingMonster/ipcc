# API 接口文档

> 文档版本：v0.4 | 最后更新：2026-05-30 | 基于后端实现代码自动提取

## 1. 说明

本文档列出"企业能碳管理中心"全部 REST API 端点，按模块分组。每个端点标注 HTTP 方法、路径、权限要求、查询参数和请求体。

**全局约定**：

- 所有响应由 `ResponseInterceptor` 统一包装为 `{ code: 0, message: 'success', data: ... }`
- 标记 ⬇ 的端点使用 `@SkipResponseWrapper()` 跳过包装（文件下载返回 binary）
- 标记 📦 的端点使用 `@UseInterceptors(CacheInterceptor)` 启用 Redis 缓存（TTL 5 分钟）
- 鉴权方式：`Authorization: Bearer <JWT>`，除 `/api/auth/login` 外所有端点均需携带
- 【新增】认证用户的 POST/PUT/PATCH/DELETE 成功响应由 `AuditInterceptor` 自动写入 AuditLog；`/api/auth/login` 由 `AuthService` 记录 LOGIN，`/api/instrument/reading` 采集读数接口不进入通用审计。
- Swagger 在线文档：`http://localhost:3000/api/docs`

**角色编码**：

| 角色       | 枚举值         | 说明                 |
| ---------- | -------------- | -------------------- |
| 系统管理员 | ADMIN          | 全局操作权限         |
| 集团管理者 | GROUP_MANAGER  | 集团级数据查看与报表 |
| 组织管理者 | ORG_MANAGER    | 本组织数据管理与审核 |
| 能耗专员   | ENERGY_OFFICER | 数据录入与仪表管理   |
| 只读用户   | VIEWER         | 仅查看数据与报表     |

---

## 2. 认证 Auth

**Controller**: `auth` | **Swagger Tag**: `Auth` | **Guard**: 无

| 方法 | 路径                | 说明               | 权限     | 参数                                    |
| ---- | ------------------- | ------------------ | -------- | --------------------------------------- |
| POST | `/api/auth/login`   | 用户登录，返回 JWT | 无需鉴权 | Body: `LoginDto` { username, password } |
| GET  | `/api/auth/profile` | 获取当前用户信息   | 已登录   | —                                       |

---

## 3. 企业信息 Company

**Controller**: `companies` | **Swagger Tag**: `Company` | **Guard**: RolesGuard

| 方法 | 路径                 | 说明             | 权限   | 参数                     |
| ---- | -------------------- | ---------------- | ------ | ------------------------ |
| GET  | `/api/companies`     | 获取默认企业信息 | 已登录 | —                        |
| PUT  | `/api/companies/:id` | 更新企业信息     | ADMIN  | Body: `UpdateCompanyDto` |

---

## 4. 组织架构 Organization

**Controller**: `org-units` | **Swagger Tag**: `Organization` | **Guard**: RolesGuard

| 方法   | 路径                 | 说明              | 权限               | 参数                     |
| ------ | -------------------- | ----------------- | ------------------ | ------------------------ |
| GET    | `/api/org-units`     | 📦 获取完整组织树 | 已登录             | —                        |
| POST   | `/api/org-units`     | 新建组织单元      | ADMIN, ORG_MANAGER | Body: `CreateOrgUnitDto` |
| PUT    | `/api/org-units/:id` | 更新组织单元      | ADMIN, ORG_MANAGER | Body: `UpdateOrgUnitDto` |
| DELETE | `/api/org-units/:id` | 删除组织单元      | ADMIN, ORG_MANAGER | —                        |

> 写操作会自动清除 Redis 中的组织树缓存。

---

## 5. 能源配置 Energy Configuration

### 5.1 能源品类

**Controller**: `energy-types` | **Swagger Tag**: `Energy Configuration` | **Guard**: RolesGuard

| 方法   | 路径                    | 说明                | 权限   | 参数                        |
| ------ | ----------------------- | ------------------- | ------ | --------------------------- |
| GET    | `/api/energy-types`     | 📦 获取全部能源品类 | 已登录 | —                           |
| POST   | `/api/energy-types`     | 新建能源品类        | ADMIN  | Body: `CreateEnergyTypeDto` |
| PUT    | `/api/energy-types/:id` | 更新能源品类        | ADMIN  | Body: `UpdateEnergyTypeDto` |
| DELETE | `/api/energy-types/:id` | 删除能源品类        | ADMIN  | —                           |

> 【新增】字段长度校验：`code` ≤ 20 字符，`name` ≤ 50 字符，`standardUnit` ≤ 20 字符。超限请求由 ValidationPipe 返回 400，不进入数据库写入。
> 写操作会自动清除 Redis 中的能源品类缓存。

### 5.2 计量点

**Controller**: `measure-points` | **Swagger Tag**: `MeasurePoint` | **Guard**: RolesGuard

| 方法   | 路径                      | 说明           | 权限               | 参数                                              |
| ------ | ------------------------- | -------------- | ------------------ | ------------------------------------------------- |
| GET    | `/api/measure-points`     | 查询计量点列表 | 已登录             | Query: `orgUnitId?`, `energyTypeId?`, `isActive?` |
| GET    | `/api/measure-points/:id` | 获取计量点详情 | 已登录             | —                                                 |
| POST   | `/api/measure-points`     | 新建计量点     | ADMIN, ORG_MANAGER | Body: `CreateMeasurePointDto`                     |
| PUT    | `/api/measure-points/:id` | 更新计量点     | ADMIN, ORG_MANAGER | Body: `UpdateMeasurePointDto`                     |
| DELETE | `/api/measure-points/:id` | 删除计量点     | ADMIN              | —                                                 |

---

## 6. 能耗记录 Energy Record

**Controller**: `energy-records` | **Swagger Tag**: `EnergyRecord` | **Guard**: RolesGuard

| 方法   | 路径                              | 说明                               | 权限                               | 参数                                                                                          |
| ------ | --------------------------------- | ---------------------------------- | ---------------------------------- | --------------------------------------------------------------------------------------------- |
| GET    | `/api/energy-records`             | 查询能耗记录                       | 已登录                             | Query: `orgUnitId?`, `energyTypeId?`, `periodType?`, `period?`, `status?`, `includeChildren?` |
| GET    | `/api/energy-records/:id`         | 获取记录详情（含修正日志）         | 已登录                             | —                                                                                             |
| POST   | `/api/energy-records`             | 录入能耗记录                       | ADMIN, ENERGY_OFFICER, ORG_MANAGER | Body: `CreateEnergyRecordDto`                                                                 |
| PUT    | `/api/energy-records/:id/correct` | 修正能耗记录（生成 CorrectionLog） | ADMIN, ENERGY_OFFICER, ORG_MANAGER | Body: `CorrectEnergyRecordDto`                                                                |
| POST   | `/api/energy-records/:id/audit`   | 审核确认能耗记录                   | ADMIN, ORG_MANAGER                 | Body: `AuditEnergyRecordDto`                                                                  |
| DELETE | `/api/energy-records/:id`         | 作废能耗记录                       | ADMIN, ENERGY_OFFICER, ORG_MANAGER | Query: `reason` (作废原因)                                                                    |

---

## 7. 产值数据 Production Value

**Controller**: `production-values` | **Swagger Tag**: `ProductionValue` | **Guard**: RolesGuard

| 方法   | 路径                               | 说明         | 权限                               | 参数                                                                         |
| ------ | ---------------------------------- | ------------ | ---------------------------------- | ---------------------------------------------------------------------------- |
| GET    | `/api/production-values`           | 查询产值数据 | 已登录                             | Query: `orgUnitId?`, `periodType?`, `period?`, `status?`, `includeChildren?` |
| GET    | `/api/production-values/:id`       | 获取产值详情 | 已登录                             | —                                                                            |
| POST   | `/api/production-values`           | 录入产值记录 | ADMIN, ENERGY_OFFICER, ORG_MANAGER | Body: `CreateProductionValueDto`                                             |
| PUT    | `/api/production-values/:id`       | 更新产值记录 | ADMIN, ENERGY_OFFICER, ORG_MANAGER | Body: `UpdateProductionValueDto`                                             |
| POST   | `/api/production-values/:id/audit` | 审核产值记录 | ADMIN, ORG_MANAGER                 | Body: `AuditProductionValueDto`                                              |
| DELETE | `/api/production-values/:id`       | 删除产值记录 | ADMIN, ENERGY_OFFICER, ORG_MANAGER | —                                                                            |

---

## 8. 能耗分析 Energy Analysis

**Controller**: `energy-analysis` | **Swagger Tag**: `EnergyAnalysis` | **Guard**: RolesGuard

| 方法 | 路径                             | 说明             | 权限   | 参数                                           |
| ---- | -------------------------------- | ---------------- | ------ | ---------------------------------------------- |
| GET  | `/api/energy-analysis/overview`  | 综合看板概览指标 | 已登录 | Query: `orgUnitId`_, `periodType`_, `period`\* |
| GET  | `/api/energy-analysis/trend`     | 能耗趋势数据     | 已登录 | Query: `orgUnitId`_, `periodType`_, `period`\* |
| GET  | `/api/energy-analysis/structure` | 能耗结构分布     | 已登录 | Query: `orgUnitId`_, `periodType`_, `period`\* |
| GET  | `/api/energy-analysis/ranking`   | 下级组织能耗排名 | 已登录 | Query: `orgUnitId`_, `periodType`_, `period`\* |

> 标注 \* 的参数为必填。

---

## 9. 预警中心 Alert

### 9.1 预警规则

**Controller**: ``(根路径) | **Swagger Tag**:`Alert` | **Guard**: RolesGuard

| 方法   | 路径                   | 说明         | 权限                               | 参数                       |
| ------ | ---------------------- | ------------ | ---------------------------------- | -------------------------- |
| GET    | `/api/alert-rules`     | 查询预警规则 | 已登录                             | Query: `orgUnitId?`        |
| POST   | `/api/alert-rules`     | 新增预警规则 | ADMIN, ENERGY_OFFICER, ORG_MANAGER | Body: `CreateAlertRuleDto` |
| PUT    | `/api/alert-rules/:id` | 更新预警规则 | ADMIN, ENERGY_OFFICER, ORG_MANAGER | Body: `UpdateAlertRuleDto` |
| DELETE | `/api/alert-rules/:id` | 删除预警规则 | ADMIN, ENERGY_OFFICER, ORG_MANAGER | —                          |

### 9.2 预警记录

| 方法 | 路径                            | 说明          | 权限                               | 参数                                                         |
| ---- | ------------------------------- | ------------- | ---------------------------------- | ------------------------------------------------------------ |
| GET  | `/api/alert-records`            | 查询预警记录  | 已登录                             | Query: `orgUnitId?`, `status?`, `level?`, `includeChildren?` |
| POST | `/api/alert-records/:id/handle` | 处理/关闭预警 | ADMIN, ENERGY_OFFICER, ORG_MANAGER | Body: `HandleAlertRecordDto`                                 |

---

## 10. 节能目标 Energy Target

**Controller**: `energy-targets` | **Swagger Tag**: `EnergyTarget` | **Guard**: RolesGuard

| 方法 | 路径                             | 说明              | 权限               | 参数                                                                          |
| ---- | -------------------------------- | ----------------- | ------------------ | ----------------------------------------------------------------------------- |
| POST | `/api/energy-targets`            | 下发/更新节能目标 | ADMIN, ORG_MANAGER | Body: { orgUnitId, energyTypeId, periodType, period, targetValue, targetTce } |
| GET  | `/api/energy-targets/completion` | 查询目标完成进度  | 已登录             | Query: `orgUnitId`_, `periodType`_, `period`\*, `includeChildren?`            |

---

## 11. 用户管理 User

**Controller**: `users` | **Swagger Tag**: `User` | **Guard**: RolesGuard

| 方法   | 路径             | 说明             | 权限  | 参数                                                   |
| ------ | ---------------- | ---------------- | ----- | ------------------------------------------------------ |
| GET    | `/api/users`     | 获取全部用户列表 | ADMIN | —                                                      |
| POST   | `/api/users`     | 新建用户         | ADMIN | Body: { username, realName, email?, phone?, roles }    |
| PUT    | `/api/users/:id` | 更新用户信息     | ADMIN | Body: { realName?, email?, phone?, isActive?, roles? } |
| DELETE | `/api/users/:id` | 删除用户         | ADMIN | —                                                      |

---

## 12. Excel 导入导出 Exchange

**Controller**: `exchange` | **Swagger Tag**: `Exchange` | **Guard**: RolesGuard

| 方法 | 路径                                  | 说明                                            | 权限                                      | 参数                                                                           |
| ---- | ------------------------------------- | ----------------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------ |
| GET  | `/api/exchange/template/:type`        | ⬇ 下载导入模板（energy-monthly / energy-daily） | 已登录                                    | Path: `type`                                                                   |
| POST | `/api/exchange/import/energy-records` | 上传 Excel 批量导入能耗记录                     | ADMIN, ENERGY_OFFICER, ORG_MANAGER        | Body: multipart/form-data `file` + Query: `conflictStrategy?` (OVERWRITE/SKIP) |
| GET  | `/api/exchange/export/energy-records` | ⬇ 导出能耗记录为 Excel                          | ADMIN, ORG_MANAGER, GROUP_MANAGER, VIEWER | Query: `orgUnitId?`, `energyTypeId?`, `periodType?`, `period?`                 |

---

## 13. 报表中心 Report

**Controller**: `report` | **Swagger Tag**: `Report` | **Guard**: RolesGuard

| 方法 | 路径                    | 说明                                       | 权限                                      | 参数                                                                                                             |
| ---- | ----------------------- | ------------------------------------------ | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| GET  | `/api/report/monthly`   | ⬇ 月度能耗报表（`?format=excel` 导出文件） | ADMIN, GROUP_MANAGER, ORG_MANAGER, VIEWER | Query: `orgUnitId`_, `period`_, `format?`                                                                        |
| GET  | `/api/report/annual`    | ⬇ 年度能耗报表（`?format=excel` 导出文件） | ADMIN, GROUP_MANAGER, ORG_MANAGER, VIEWER | Query: `orgUnitId`_, `period`_, `format?`                                                                        |
| GET  | `/api/report/benchmark` | ⬇ 能效对标报表（`?format=excel` 导出文件） | ADMIN, GROUP_MANAGER, ORG_MANAGER, VIEWER | Query: `orgUnitId`_, `periodType`_, `period`\*, `format?`                                                        |
| GET  | `/api/report/custom`    | ⬇ 自定义报表（`?format=excel` 导出文件）   | ADMIN, GROUP_MANAGER, ORG_MANAGER, VIEWER | Query: `orgUnitId`_, `periodType`_, `periodStart`_, `periodEnd`_, `energyTypeId?`, `includeChildren?`, `format?` |

---

## 14. 设备台账 Equipment

**Controller**: `equipment` | **Swagger Tag**: `Equipment` | **Guard**: RolesGuard

| 方法   | 路径                 | 说明               | 权限               | 参数                       |
| ------ | -------------------- | ------------------ | ------------------ | -------------------------- |
| GET    | `/api/equipment`     | 按组织查询设备列表 | 已登录             | Query: `orgUnitId`\*       |
| POST   | `/api/equipment`     | 新增设备           | ADMIN, ORG_MANAGER | Body: `CreateEquipmentDto` |
| PUT    | `/api/equipment/:id` | 编辑设备           | ADMIN, ORG_MANAGER | Body: `UpdateEquipmentDto` |
| DELETE | `/api/equipment/:id` | 删除设备           | ADMIN, ORG_MANAGER | —                          |

---

## 15. 仪表采集 Instrument

**Controller**: `instrument` | **Swagger Tag**: `Instrument` | **Guard**: RolesGuard

| 方法 | 路径                       | 说明                                       | 权限                  | 参数                                                                     |
| ---- | -------------------------- | ------------------------------------------ | --------------------- | ------------------------------------------------------------------------ |
| POST | `/api/instrument/reading`  | 提交仪表读数（自动生成能耗记录）           | ADMIN, ENERGY_OFFICER | Body: `SubmitReadingDto` { meterId, rawValue, timestamp, remarks? }      |
| GET  | `/api/instrument/status`   | 获取仪表采集状态（在线状态、最后读数时间） | 已登录                | Query: `orgUnitId?`                                                      |
| GET  | `/api/instrument/readings` | 查询仪表采集历史记录                       | 已登录                | Query: `meterId?`, `measurePointId?`, `startDate?`, `endDate?`, `limit?` |
| GET  | `/api/instrument/logs`     | 【新增】查询采集接收排错时序日志           | ADMIN                 | Query: `meterId?`, `status?`, `page?`, `limit?`                          |

---

## 16. 审计日志 Audit

**Controller**: `audit-logs` | **Swagger Tag**: `Audit` | **Guard**: RolesGuard

| 方法 | 路径                        | 说明                 | 权限  | 参数                                                                                     |
| ---- | --------------------------- | -------------------- | ----- | ---------------------------------------------------------------------------------------- |
| GET  | `/api/audit-logs`           | 查询审计日志（分页） | ADMIN | Query: `userId?`, `action?`, `resource?`, `startDate?`, `endDate?`, `page?`, `pageSize?` |
| GET  | `/api/audit-logs/actions`   | 获取已有操作类型列表 | ADMIN | —                                                                                        |
| GET  | `/api/audit-logs/resources` | 获取已有资源类型列表 | ADMIN | —                                                                                        |

**操作类型枚举**：【新增】CREATE / UPDATE / DELETE / LOGIN / AUDIT / CORRECT / HANDLE / VOID / EXPORT / IMPORT

**资源类型示例**：EnergyRecord / AlertRule / User / Equipment / ...

---

## 17. 统计

| 类别            | 数量 |
| --------------- | ---- |
| 模块总数        | 16   |
| 端点总数        | 63   |
| GET             | 36   |
| POST            | 17   |
| PUT             | 8    |
| DELETE          | 7    |
| 跳过响应包装 ⬇  | 6    |
| Redis 缓存 📦   | 2    |
| Multer 文件上传 | 1    |

---

## 附录 A：模块路由快速索引

```
GET    /api/auth/login          → 登录
GET    /api/auth/profile        → 用户信息
GET    /api/companies           → 企业信息
PUT    /api/companies/:id       → 更新企业
GET    /api/org-units           → 组织树
POST   /api/org-units           → 新建组织
PUT    /api/org-units/:id       → 更新组织
DELETE /api/org-units/:id       → 删除组织
GET    /api/energy-types        → 能源品类
POST   /api/energy-types        → 新建品类
PUT    /api/energy-types/:id    → 更新品类
DELETE /api/energy-types/:id    → 删除品类
GET    /api/measure-points      → 计量点列表
GET    /api/measure-points/:id  → 计量点详情
POST   /api/measure-points      → 新建计量点
PUT    /api/measure-points/:id  → 更新计量点
DELETE /api/measure-points/:id  → 删除计量点
GET    /api/energy-records      → 能耗记录
GET    /api/energy-records/:id  → 记录详情
POST   /api/energy-records      → 录入记录
PUT    /api/energy-records/:id/correct → 修正记录
POST   /api/energy-records/:id/audit   → 审核记录
DELETE /api/energy-records/:id  → 作废记录
GET    /api/production-values   → 产值数据
GET    /api/production-values/:id → 产值详情
POST   /api/production-values   → 录入产值
PUT    /api/production-values/:id → 更新产值
POST   /api/production-values/:id/audit → 审核产值
DELETE /api/production-values/:id → 删除产值
GET    /api/energy-analysis/overview  → 看板概览
GET    /api/energy-analysis/trend     → 能耗趋势
GET    /api/energy-analysis/structure → 能耗结构
GET    /api/energy-analysis/ranking   → 能耗排名
GET    /api/alert-rules         → 预警规则
POST   /api/alert-rules         → 新建规则
PUT    /api/alert-rules/:id     → 更新规则
DELETE /api/alert-rules/:id     → 删除规则
GET    /api/alert-records       → 预警记录
POST   /api/alert-records/:id/handle → 处理预警
POST   /api/energy-targets      → 下发目标
GET    /api/energy-targets/completion → 目标进度
GET    /api/users               → 用户列表
POST   /api/users               → 新建用户
PUT    /api/users/:id           → 更新用户
DELETE /api/users/:id           → 删除用户
GET    /api/exchange/template/:type → 下载模板
POST   /api/exchange/import/energy-records → 导入数据
GET    /api/exchange/export/energy-records → 导出数据
GET    /api/report/monthly      → 月度报表
GET    /api/report/annual       → 年度报表
GET    /api/report/benchmark    → 能效对标
GET    /api/report/custom       → 自定义报表
GET    /api/equipment           → 设备列表
POST   /api/equipment           → 新增设备
PUT    /api/equipment/:id       → 编辑设备
DELETE /api/equipment/:id       → 删除设备
POST   /api/instrument/reading  → 仪表读数
GET    /api/instrument/status   → 采集状态
GET    /api/instrument/readings → 采集历史
GET    /api/instrument/logs     → 采集接收排错日志
GET    /api/audit-logs          → 审计日志
GET    /api/audit-logs/actions  → 操作类型
GET    /api/audit-logs/resources → 资源类型
```

---

## 附录 B：修订记录

| 版本 | 日期       | 修订内容                                                                                  | 修订原因                                                |
| ---- | ---------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| v0.1 | 2026-05-26 | 初稿：覆盖全部 16 模块、63 端点                                                           | —                                                       |
| v0.2 | 2026-05-29 | 【新增】补充全局写操作审计约定，更新 Audit 操作类型枚举，明确登录与仪表采集接口的审计边界 | NestJS 全局 AuditInterceptor 实现完成，需同步接口文档   |
| v0.3 | 2026-05-29 | 【新增】补充能源品类 DTO 字段长度校验说明                                                 | 修复能源品类创建接口因超长字段落到数据库返回 500 的问题 |
| v0.4 | 2026-05-30 | 【新增】增加 GET /api/instrument/logs 查询采集日志端点                                    | 为前端提供调试排除错误和数据分析支持                    |
