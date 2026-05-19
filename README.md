# 企业能碳管理中心

## 项目简介

本项目用于构建"企业能碳管理中心"信息化平台，支撑企业能源与碳排放管理场景，目标是帮助企业建立清晰、可追踪、可分析的能碳管理体系，为能耗监测、碳排核算、经营分析、预警管控和管理决策提供支撑。

## 当前版本

当前处于项目启动阶段，核心实现能耗管理闭环，为后续碳排核算和园区扩展预留架构空间。

## 技术栈

- **后端**: Node.js + Express + Mysql
- **前端**: React + Chart.js (规划中)
- **数据库**: Mysql (可配置)
- **测试**: Jest + Supertest
- **构建工具**: Webpack
- **代码质量**: ESLint

## 项目结构

```
/
├── README.md                # 项目说明
├── AGENTS.md              # Agent协作规范
├── doc/                   # 项目文档
│   ├── requirements/      # 需求文档
│   ├── design/           # 设计文档
│   ├── data/             # 数据定义
│   └── testing/          # 测试文档
├── src/                  # 源代码
│   ├── config/           # 配置文件
│   ├── controllers/      # 控制器
│   ├── models/          # 数据模型
│   ├── routes/           # 路由定义
│   ├── services/         # 业务服务
│   ├── middleware/      # 中间件
│   ├── utils/           # 工具函数
│   └── index.js         # 应用入口
├── tests/               # 测试文件
├── data/               # 数据文件与模板
├── scripts/            # 脚本文件
└── docs/               # API文档
```

## 快速开始

### 安装依赖

```bash
npm install
```

### 运行开发服务器

```bash
npm run dev
```

### 运行测试

```bash
npm test
```

### 构建生产版本

```bash
npm run build
```

## 项目模块

### 核心模块

1. **基础台账管理**: 组织架构、设备台账、计量点管理
2. **能源数据管理**: 能源品类、数据采集、统计汇总
3. **碳排核算管理**: 活动数据、排放因子、核算规则
4. **报表与看板**: 能耗分析、趋势对比、可视化展示
5. **预警与跟踪**: 异常监测、目标考核、整改跟踪

### 管理层级

- 集团
- 子公司
- 工厂
- 车间
- 设备/计量点

## 数据来源策略

1. **仪表采集为主**
2. **系统接口对接为辅**
3. **人工填报作为兜底**

## 开发规范

1. 使用ESLint进行代码质量控制
2. 遵循RESTful API设计原则
3. 编写单元测试和集成测试
4. 使用Swagger生成API文档
5. 遵循Git提交规范

## 部署

项目采用容器化部署，支持Docker和Kubernetes：

```bash
# 使用Docker运行
docker-compose up -d

# 构建Docker镜像
docker build -t energy-carbon-platform .
```

## 贡献

请遵循项目的贡献指南，提交代码前请确保：

1. 代码通过ESLint检查
2. 运行测试并确保全部通过
3. 更新相关文档
4. 遵循项目的Git提交规范

## 许可证

MIT License - 详见 [LICENSE](LICENSE) 文件