# 工作进度与TODO清单

> 版本：v0.9 | 创建：2026-05-26 | 最后更新：2026-05-29 | 状态：进行中

## 一、当前完成情况总览

### 已完成模块

| 类别 | 内容 | 状态 |
|------|------|------|
| 后端模块 | 18 个模块（Auth/Company/OrgUnit/EnergyType/MeasurePoint/EnergyRecord/ProductionValue/EnergyAnalysis/EnergyTarget/Alert/User/Report/Equipment/Exchange/Instrument/Audit/Prisma/Common） | ✅ |
| 前端页面 | 17 个页面（Login/Dashboard/Energy×4/Alert×2/Report/Carbon×2/System×6） | ✅ |
| 数据模型 | 15 实体 + 8 枚举（含 AuditLog） | ✅ |
| API 文档 | `docs/design/API接口文档.md` v0.1 | ✅ |
| Excel 导入导出 | 模板下载 + 批量导入 + 筛选导出 | ✅ |
| 报表中心 | 月度/年度/对标/自定义 + Excel 导出 | ✅ |
| 设备台账 | 完整 CRUD + 前端页面 | ✅ |
| 仪表采集 | 读数提交 + 状态监控 + 历史查询 | ✅ |
| 审计日志 | AuditLog 表 + 查询筛选 + 详情抽屉 | ✅ |
| RBAC 后端 | JWT + RolesGuard + @Roles 装饰器 | ✅ |
| RBAC 前端 | 菜单过滤 + 按钮级权限 + 动态用户显示 | ✅ |
| Redis 缓存 | 组织树 + 能源品类列表缓存，写操作自动失效 | ✅ |
| 安全加固 | user/energy-target 控制器添加 RolesGuard | ✅ |
| 移动端适配 | Sider breakpoint + Table scroll + 汉堡按钮 | ✅ |
| 后端编译 | `tsc --noEmit` 零错误 | ✅ |
| 前端编译 | `tsc --noEmit` + `vite build` 零错误 | ✅ |

### 已有测试

| 测试类型 | 数量 | 状态 |
|---------|------|------|
| 后端单元测试 | 31 套件 / 205 用例 / 62.66% 覆盖率 | ✅ 通过 |
| 前端单元测试 | 6 套件 / 11 用例（3 组件 + 3 集成） | ✅ 通过 |

---

## 二、待办工作清单

### P0 — 文档同步（阻塞后续协作）

- [x] **P0-1** 更新 `CLAUDE.md` — 模块数 11→16、新增 exchange/instrument/audit/equipment 模块，前端页面列表增加 Report/Carbon/Equipment/Audit（2026-05-26）
- [x] **P0-2** 更新 `docs/design/页面结构与菜单设计.md` — v0.6，新增 3.6.6 审计日志、更新未实现清单、修正碳排管理描述（2026-05-26）
- [x] **P0-3** 更新 `docs/testing/测试与验收清单.md` — v0.3，功能状态更新、测试结果 5/5、关键待办更新（2026-05-26）
- [x] **P0-4** 更新 `docs/design/核心数据模型.md` — v0.4，新增 AuditLog 3.14 节、ER 图更新、实体汇总更新（2026-05-26）

### P1 — 测试补齐（保障质量底线）

- [x] **P1-1** 后端 service 层单元测试（2026-05-26，14 套件 / 99 用例全通过）
  - [x] org-unit.service
  - [x] energy-type.service
  - [x] energy-record.service
  - [x] alert.service
  - [x] user.service
  - [x] equipment.service
  - [x] instrument.service
  - [x] exchange.service
  - [x] report.service
  - [x] audit.service
- [x] **P1-2** 后端 controller 层单元测试（每个 controller 至少 1 个用例）（2026-05-26，21 套件 / 131 用例全通过）
- [x] **P1-3** 前端组件测试（至少覆盖 Dashboard、EnergyEntry、AlertRules 3 个核心页面）（2026-05-26）
- [x] **P1-4** 后端测试覆盖率 ≥ 60%（2026-05-26，62.66% 语句 / 64.22% 行）

### P2 — 功能补全（对齐设计文档）

- [x] **P2-1** 数据范围隔离（`orgScopeId`）— 后端查询按用户 `orgScopeId` 过滤数据（2026-05-26，JwtStrategy 计算 orgScopeIds + 10 个 Service 统一过滤 + 28 个测试断言修正）
- [x] **P2-2** 前端权限补全（2026-05-26，5 个页面统一改用 hasRole/canEdit 工具函数，消除硬编码 localStorage 读取）
- [x] **P2-3** 数据模型字段补全（2026-05-26，Schema 新增 EnergyCategory/EquipmentStatus 枚举 + 6 个 DTO 更新）
  - [x] OrgUnit 增加 `region`（GridRegion）、`energyManager` 字段 + DTO
  - [x] EnergyType 增加 `category` 枚举（8 类：电力/天然气/水/蒸汽/煤炭/油品/热力/其他）+ DTO
  - [x] Equipment 增加 `status` 枚举（运行/停机/报废）+ DTO
- [x] **P2-4** 仪表采集前端页面（2026-05-26，Instrument 页面含组织树 + 采集状态/历史读数双 Tab + 路由/菜单/权限注册）
- [x] **P2-5** 碳排管理占位页 → 真实功能（2026-05-26，后端 CarbonFactor 模型 + carbon 模块 6 端点 + 前端碳排核算页 + 排放因子 CRUD 页）

### P3 — 工程完善（长期质量）

- [ ] **P3-1** 前端 E2E 测试框架搭建（Playwright 或 Cypress）
- [ ] **P3-2** CI/CD 流水线配置（GitHub Actions：lint + test + build）
- [ ] **P3-3** 后端日志系统（Winston 或 Pino，替代 console.log）
- [ ] **P3-4** 数据库迁移文件生成（当前仅 `prisma db push`，无迁移历史）

---

## 三、执行约定

1. **所有工作按 P0 → P1 → P2 → P3 顺序推进**，不可跳级
2. **每完成一项，在本文件中将 `[ ]` 改为 `[x]`**，标注完成日期
3. **每完成一个 P 级别，运行阶段检查清单（G-1~G-8）并记录结果**
4. **发现新问题或偏离设计时，先更新本文档再执行**

## 四、阶段检查清单（每个 P 级别完成后执行）

| # | 检查项 |
|---|--------|
| G-1 | 后端 `tsc --noEmit` 零错误 |
| G-2 | 前端 `tsc --noEmit` 零错误 |
| G-3 | 前端 Vite 构建成功 |
| G-4 | 后端服务正常启动 |
| G-5 | 设计文档一致性比对 |
| G-6 | 测试套件通过 |
| G-7 | API 端点可验证 |
| G-8 | 文档体系同步 |

---

## 五、修订记录

| 版本 | 日期 | 修订内容 |
|------|------|---------|
| v0.1 | 2026-05-26 | 初稿：梳理完成状态、制定 P0-P3 工作计划 |
| v0.2 | 2026-05-26 | P0 全部完成：CLAUDE.md、页面结构与菜单设计、测试与验收清单、核心数据模型 4 文档同步 |
| v0.3 | 2026-05-26 | P1 全部完成：14 service + 21 controller 测试套件，后端覆盖率 62.66% |
| v0.4 | 2026-05-26 | P2 全部完成：数据范围隔离 + 前端权限补全 + 数据模型补全 + 仪表采集页 + 碳排管理 |
| v0.5 | 2026-05-26 | P2 阶段验证通过：G-1~G-8 全部通过 |
| v0.6 | 2026-05-26 | 临时任务：数据清零 + 业务流测试数据（8 组织 + 60 能耗记录 + 18 产值 + 5 目标 + 2 预警 + 5 碳因子）|
| v0.7 | 2026-05-26 | 业务流 API 验证：11 类端点全部通过（Auth/Record/Analysis/Production/Target/Alert/Carbon/Report/Equipment/Instrument/DataScope） |
| v0.8 | 2026-05-27 | 视觉与全功能验证完成：在 http://127.0.0.1:5174 运行全页面视觉验证，无 CORS 及报错，创建 optimization_plan.md 并通过 G-1~G-8 校验 |
| v0.9 | 2026-05-29 | 新增前端路由守卫 RequireAuth，未登录访问私有路由（如 /dashboard）自动重定向至 /login 登录页 |


