# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 设计文档优先

本项目的设计文档在 `docs/design/` 中。接到任何开发任务时：

1. **先读设计文档，再写代码**。设计文档是约束，不是参考。
2. 设计文档定义了菜单、路由、字段、角色、流程——必须遵守。
3. 如果设计模糊，标注假设并确认，不要自行填补后静默提交。
4. **工作进度与 TODO** 见 `docs/工作进度与TODO清单.md`，所有任务按 P0→P1→P2→P3 优先级推进。
5. **API 接口文档** 见 `docs/design/API接口文档.md`，覆盖全部 63 个端点。

给 AI 子代理下发任务时，**必须将相关设计文档内容作为 prompt 上下文传递**，并包含：

> "以设计文档为准。如偏离设计，须标注'【偏离设计】'并说明原因。"

## 常用命令

### 后端（`backend/`）

```bash
npm run start:dev      # 启动开发服务器 → http://localhost:3000/api
npm run build           # 编译 NestJS 项目
npm run lint            # ESLint
npm run test            # 运行所有 Jest 测试
npm run test:watch      # Jest watch 模式
npx prisma generate     # 生成 Prisma Client
npx prisma db push      # 同步 Schema 到数据库（不生成迁移文件）
npx prisma db seed      # 导入种子数据（admin / 能源品类）
npx prisma studio       # 打开 Prisma 数据库浏览器
```

Swagger 文档：`http://localhost:3000/api/docs`
默认管理员：`admin` / `Admin@2026!`

### 前端（`frontend/`）

```bash
npm run dev             # 启动 Vite 开发服务器 → http://localhost:5173
npm run build           # tsc + vite build
npm run lint            # ESLint
npm run test            # Vitest
```

### 阶段检查清单（不可跳过）

| # | 检查项 |
|---|--------|
| G-1 | 后端 `tsc --noEmit` 零错误 |
| G-2 | 前端 `tsc --noEmit` 零错误 |
| G-3 | 前端 Vite 构建成功 |
| G-4 | 后端服务正常启动 |
| G-5 | **设计文档一致性比对**：Menu→Routes、Prisma Schema→核心数据模型、Controller→模块设计 |
| G-6 | 测试套件通过 |
| G-7 | API 端点可验证（curl 或 Swagger） |
| G-8 | **文档体系同步**：修订文档已按关联矩阵同步更新所有关联文档 |

## 架构概览

### 后端（NestJS 11 + Prisma 7 + PostgreSQL 16）

- **入口**：`src/main.ts` — 全局前缀 `/api`，CORS 开放，Swagger 挂载 `/api/docs`
- **全局管道**：`ValidationPipe`（whitelist + transform）
- **全局守卫**：`JwtAuthGuard`（默认启用，`@Public()` 跳过）+ `RolesGuard`（`@Roles(RoleCode.ADMIN)` 控制）
- **全局拦截器**：`ResponseInterceptor` 自动包装为 `{ code: 0, message: 'success', data: ... }`；`@SkipResponseWrapper()` 标记的端点透传原始响应（用于文件下载）
- **全局异常过滤器**：`GlobalExceptionFilter` 捕获所有异常并返回统一格式
- **Redis 缓存**：`CacheModule`（基于 ioredis），组织树和能源品类列表已启用缓存，写操作自动失效

**模块结构**（16 个业务模块，每个模块 4 文件：Module / Controller / Service / DTO）：

| 模块 | 职责 |
|------|------|
| `auth/` | 登录、JWT 签发与验证、`jwt.strategy.ts` |
| `prisma/` | PrismaService 全局单例 |
| `company/` | 企业主体 CRUD |
| `org-unit/` | 组织树 CRUD（支持 parentId 递归） |
| `energy-type/` | 能源品类 + 单位换算 CRUD |
| `measure-point/` | 计量点 CRUD |
| `energy-record/` | 能耗记录：录入/修正/审核/作废，状态机流转 |
| `production-value/` | 产值数据 CRUD + 审核 |
| `energy-analysis/` | 统计分析：概览/趋势/结构/排名（直接查询聚合） |
| `energy-target/` | 节能目标考核 |
| `alert/` | 预警规则 CRUD + 预警记录处理 |
| `user/` | 用户 CRUD + 角色关联 + 权限校验 |
| `exchange/` | Excel 导入导出：模板下载 + 批量导入 + 筛选导出 |
| `report/` | 报表中心：月度/年度/能效对标/自定义报表 + Excel 导出 |
| `equipment/` | 设备台账 CRUD（按组织单元管理） |
| `instrument/` | 仪表采集：读数提交 + 采集状态监控 + 历史查询 |
| `audit/` | 操作审计日志：记录关键操作，支持分页筛选查询 |

**关键约定**：
- 所有端点返回 Promise，由全局拦截器包装
- DTO 使用 `class-validator` 装饰器验证
- 数据库操作通过 PrismaService，禁止拼接 SQL
- 角色编码使用 `RoleCode` 枚举：ADMIN / GROUP_MANAGER / ORG_MANAGER / ENERGY_OFFICER / VIEWER

### 数据模型（15 实体）

Schema 文件：`backend/prisma/schema.prisma`

- **主数据**：Company → OrgUnit（树形）→ MeasurePoint / Equipment
- **能源品类**：EnergyType + UnitConversion（录入单位 → 标准单位换算）
- **业务数据**：EnergyRecord（状态机）→ CorrectionLog / EnergyStats（聚合缓存）
- **产值与考核**：ProductionValue / EnergyTarget
- **预警**：AlertRule（按 OrgUnit+EnergyType 唯一）→ AlertRecord
- **用户权限**：User + UserRole（M:N，含 orgScope 数据范围）
- **审计日志**：AuditLog（记录用户关键操作，支持 JSON 详情）
- **9 个枚举**：OrgLevel / DataSource / CollectCycle / PeriodType / RecordStatus / CorrectionAction / AlertLevel / AlertStatus / GridRegion / RoleCode

### 前端（React 18 + Vite 5 + Ant Design 5）

- **入口**：`src/main.tsx` → RouterProvider + QueryClientProvider
- **路由**：`src/router/index.tsx` — 17 路由，懒加载，`/` 重定向到 `/dashboard`
- **布局**：`src/layouts/AppLayout.tsx` — Ant Design Layout：侧边菜单（6 组）+ 顶栏 + Outlet
- **请求封装**：`src/utils/request.ts` — Axios 实例，自动注入 JWT Token，自动解包响应 `{ code: 0, data }`，401 时清除 Token 并跳转登录页

**页面目录**（`src/pages/`）：

| 路径 | 页面 | 说明 |
|------|------|------|
| `/login` | Login | 独立页面，不套 AppLayout |
| `/dashboard` | Dashboard | 4 指标卡 + 趋势柱状图 + 结构饼图 + 排名表 |
| `/energy/entry` | Energy/Entry | 手工填报/修正/审核/作废 |
| `/energy/analysis` | Energy/Analysis | 结构/趋势/排名 三 Tab |
| `/energy/production` | Energy/Production | 产值录入 |
| `/energy/target` | Energy/Target | 目标下发 + 进度追踪 |
| `/alert/list` | Alert/List | 预警筛选 + 处理 |
| `/alert/rules` | Alert/Rules | 规则配置 + 启停 |
| `/system/org` | System/Org | 组织树 + CRUD |
| `/system/energy-config` | System/EnergyConfig | 品类 + 计量点 两 Tab |
| `/system/permission` | System/Permission | 用户列表 + 角色配置 |
| `/system/info` | System/Info | 企业基础信息 |
| `/system/equipment` | System/Equipment | 设备台账 CRUD |
| `/system/audit` | System/Audit | 操作审计日志查询 |
| `/report` | Report | 报表中心：月度/年度/对标/自定义 四 Tab |
| `/carbon/accounting` | Carbon/Accounting | 碳排核算（Phase 2 占位） |
| `/carbon/factor` | Carbon/Factor | 排放因子管理（Phase 2 占位） |

**关键约定**：
- 所有 API 请求必须通过 `utils/request.ts`，禁止直接 `import axios from 'axios'`
- 数据获取优先使用 TanStack Query（`useQuery` / `useMutation`）
- 页面组件懒加载（`React.lazy`），路由配置中统一 `Suspense`
- 状态管理使用 Zustand（5.x），不引入 Redux

## 代码与文档同步

- 如果代码偏离了设计，且有充分理由 → 同一变更中更新设计文档（版本号递增 + 修订记录）。
- 如果代码偏离了设计，且无充分理由 → 修复代码对齐设计。
- 涉及接口、数据模型、配置项变更时，必须同步更新 `docs/design/` 中对应文档。
- 详细规则见 AGENTS.md §8.4（文档修订规范）和 §8.6（跨文档同步约束矩阵）。
