# 企业能碳管理中心

> 文档版本：v1.0 | 最后更新：2026-05-21

## 项目简介

本项目用于构建"企业能碳管理中心"信息化平台，支撑企业能源与碳排放管理场景。一期聚焦能耗管理闭环，涵盖组织台账、能源数据录入与分析、节能目标考核、预警跟踪、综合看板等功能，为后续碳排核算和园区扩展预留架构空间。

## 当前状态

**阶段二完成**：前后端一期代码框架已搭建完毕，12 个业务页面 + 11 个后端模块 + 14 个数据库实体，前后端联调通过。

## 技术栈

### 后端

| 组件 | 版本 | 说明 |
|------|------|------|
| 运行时 | Node.js 20 LTS | — |
| 框架 | NestJS 11.x | 模块化架构，DI / Guard / Pipe |
| ORM | Prisma 7.x | Schema 即类型，迁移管理 |
| 数据库 | PostgreSQL 16.x | 时序聚合、窗口函数 |
| 认证 | @nestjs/jwt + @nestjs/passport | JWT + bcrypt |
| API 文档 | @nestjs/swagger | Swagger 自动生成（`/api/docs`） |
| 校验 | class-validator + class-transformer | DTO 管道校验 |

### 前端

| 组件 | 版本 | 说明 |
|------|------|------|
| 框架 | React 18.x + Vite 5.x + TypeScript 5.x | — |
| UI 库 | Ant Design 5.x | Table / Form / Tree / Modal |
| 图表 | ECharts 5.x (echarts-for-react) | 趋势图、饼图、柱状图 |
| 数据请求 | TanStack Query 5.x + Axios 1.x | 统一封装 `utils/request.ts` |
| 路由 | React Router 6.x | 懒加载页面 |

## 项目结构

```
ipcc/
├── README.md                       # 项目说明
├── AGENTS.md                       # Agent 协作规范
├── CLAUDE.md                       # Claude Code 指令
├── docs/                            # 项目文档
│   ├── README.md                   # 文档索引
│   ├── requirements/               # 需求文档
│   │   └── 项目范围梳理.md
│   ├── design/                     # 设计文档
│   │   ├── 系统初步方案.md          # 技术栈、模块、路线图
│   │   ├── 页面结构与菜单设计.md     # 菜单层级、页面清单
│   │   ├── 核心数据模型.md          # 14 实体字段定义、ER 关系
│   │   ├── 角色权限划分.md          # 5 角色、权限矩阵、数据策略
│   │   ├── 模块数据流转关系.md       # 业务流、聚合引擎、API 清单
│   │   └── 外部系统集成边界.md       # 仪表采集、文件导入、外部对接
│   ├── data/                       # 数据字典与口径
│   │   ├── 能源数据字典.md          # 15 种能源品类、单位、折标系数
│   │   ├── 核心数据对象与口径说明.md
│   │   ├── 碳排核算口径说明.md       # Scope 1/2 核算公式
│   │   └── 导入模板字段说明.md
│   ├── prototype/                  # 原型评审
│   │   ├── 原型页面评审与落地建议.md
│   │   └── lumina_energy_management/
│   └── testing/                    # 测试文档
│       └── 测试与验收清单.md
│
├── backend/                        # 后端 NestJS 工程
│   ├── src/
│   │   ├── common/                 # 统一响应、异常过滤器、常量
│   │   ├── prisma/                 # Prisma Service 全局封装
│   │   ├── auth/                   # 登录 / JWT / 多角色 Guard
│   │   ├── company/                # 企业主体 CRUD
│   │   ├── org-unit/               # 组织架构树 CRUD
│   │   ├── energy-type/            # 能源品类 + 单位换算 CRUD
│   │   ├── measure-point/          # 计量点 CRUD
│   │   ├── energy-record/          # 能耗记录（录入/修正/审核/作废）
│   │   ├── production-value/       # 产值数据 CRUD
│   │   ├── energy-analysis/        # 统计分析（概览/趋势/结构/排名）
│   │   ├── energy-target/          # 节能目标考核
│   │   ├── alert/                  # 预警规则 + 预警记录
│   │   ├── user/                   # 用户 + 角色 + 权限 CRUD
│   │   └── main.ts                 # 应用入口
│   ├── prisma/
│   │   ├── schema.prisma           # 14 实体 + 8 枚举
│   │   └── seed.ts                 # 种子数据（admin + 6 能源品类）
│   ├── package.json
│   └── .env                        # 数据库连接、JWT 配置
│
├── frontend/                       # 前端 React 工程
│   ├── src/
│   │   ├── utils/
│   │   │   └── request.ts          # Axios 封装（Token 注入、响应解包、401 拦截）
│   │   ├── pages/
│   │   │   ├── Login/              # 登录页
│   │   │   ├── Dashboard/          # 综合看板（指标卡、趋势、结构、排名）
│   │   │   ├── Energy/
│   │   │   │   ├── Entry/          # 能耗数据录入（手工填报/修正/审核/作废）
│   │   │   │   ├── Analysis/       # 能耗统计分析（结构/趋势/排名）
│   │   │   │   ├── Production/     # 产值数据录入
│   │   │   │   └── Target/         # 节能目标考核
│   │   │   ├── Alert/
│   │   │   │   ├── List/           # 预警消息列表
│   │   │   │   └── Rules/          # 预警规则配置
│   │   │   └── System/
│   │   │       ├── Org/            # 组织架构管理
│   │   │       ├── EnergyConfig/   # 能源配置（品类+计量点）
│   │   │       ├── Permission/     # 用户权限管理
│   │   │       └── Info/           # 企业基础信息
│   │   ├── layouts/
│   │   │   └── AppLayout.tsx       # 侧边菜单 + 顶栏 + 内容区
│   │   ├── router/
│   │   │   └── index.tsx           # React Router 配置（12 路由）
│   │   └── main.tsx
│   ├── package.json
│   └── vite.config.ts              # Vite 配置（含 /api 代理）
│
└── 工业企业和园区数字化能碳管理中心建设指南.pdf
```

## 项目模块

### 一期已实现

| 模块 | 后端服务 | 前端页面 | 说明 |
|------|---------|---------|------|
| 综合看板 | energy-analysis | Dashboard | 4 指标卡 + 趋势柱状图 + 结构饼图 + 排名表 |
| 能耗数据录入 | energy-record | Energy/Entry | 手工填报 + 修正 + 审核 + 作废 + 修正日志 |
| 能耗统计分析 | energy-analysis | Energy/Analysis | 品类结构 / 同比趋势 / 能效排名 三 Tab |
| 产值数据录入 | production-value | Energy/Production | 月度/年度产值录入 + 审核 |
| 节能目标考核 | energy-target | Energy/Target | 目标下发 + 进度追踪 + 超额告警 |
| 预警消息列表 | alert | Alert/List | 预警筛选 + 处理 + 关闭 |
| 预警规则配置 | alert | Alert/Rules | 突增/突降阈值 + 快捷启停 |
| 组织架构管理 | org-unit | System/Org | 组织树 + 新增/编辑/删除 + 层级 Pill Tag |
| 能源配置 | energy-type + measure-point | System/EnergyConfig | 品类 + 计量点 两 Tab CRUD |
| 用户权限管理 | user | System/Permission | 用户列表 + 多角色配置 + 数据范围绑定 |
| 企业基础信息 | company | System/Info | 工商信息 + 电网区域配置 |
| 认证 | auth | Login | JWT 登录 + 多角色 Token |

## 管理层级

- 集团 (GROUP)
- 子公司 (SUBSIDIARY)
- 工厂 (FACTORY)
- 车间 (WORKSHOP)
- 设备 / 计量点

## 快速开始

### 前提条件

- Node.js 20 LTS
- PostgreSQL 16（数据库 `mydb` 已创建）
- Bash shell（推荐 Git Bash）

### 后端

```bash
cd backend
cp .env.example .env   # 编辑 .env 配置数据库连接
npm install
npx prisma generate    # 生成 Prisma Client
npx prisma db push     # 同步 Schema 到数据库
npx prisma db seed     # 导入种子数据（admin / 能源品类）
npm run start:dev      # 启动开发服务器 → http://localhost:3000
```

Swagger 文档：`http://localhost:3000/api/docs`

默认管理员：`admin` / `Admin@2026!`

### 前端

```bash
cd frontend
npm install
npm run dev            # 启动 Vite 开发服务器 → http://localhost:5173
```

## 数据来源策略

一期以手工填报为主，二期补充仪表采集和 Excel 导入：

1. **手工填报**（一期已实现）：单条录入、表格批量录入、修正/审核/作废
2. **仪表采集**（二期）：REST API 数据推送、采集状态监控
3. **文件导入**（二期）：Excel 模板下载、批量导入、校验预览

## 贡献

1. 阅读 `docs/design/` 中的设计文档后再编码。
2. 涉及接口、数据模型变更须同步更新对应设计文档。
3. 每个文档修订必须保留版本记录和修订说明（详见 AGENTS.md §8.4）。
4. 代码通过前后端 TypeScript 编译。

---

## 附录：修订记录

| 版本 | 日期 | 修订内容 | 修订原因 |
|------|------|---------|---------|
| v1.0 | 2026-05-21 | 全面重写：更新技术栈（NestJS+Prisma+React+Vite）、项目结构（backend/frontend/doc）、模块清单（11模块+12页面）、快速开始指南 | 原 README 为模板占位内容（Express+MySQL），与一期实际代码完全不同 |
