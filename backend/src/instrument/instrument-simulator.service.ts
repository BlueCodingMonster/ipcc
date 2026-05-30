import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { InstrumentService } from './instrument.service';
import * as crypto from 'crypto';

@Injectable()
export class InstrumentSimulatorService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(InstrumentSimulatorService.name);
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly instrumentService: InstrumentService,
  ) {}

  onModuleInit() {
    if (process.env.NODE_ENV === 'test') {
      this.logger.log('测试环境：自动采集数据模拟器处于禁用状态');
      return;
    }

    if (process.env.SIMULATOR_ENABLED === 'false') {
      this.logger.log('配置：自动采集数据模拟器已关闭 (SIMULATOR_ENABLED=false)');
      return;
    }

    const intervalSec = process.env.SIMULATOR_INTERVAL_SEC
      ? Number(process.env.SIMULATOR_INTERVAL_SEC)
      : 180; // 默认每 3 分钟运行一次

    this.logger.log(`启动自动采集数据模拟器，周期为 ${intervalSec} 秒`);

    // 延迟 5 秒后执行首次模拟，防止系统启动初期数据库尚未加载完成
    setTimeout(() => void this.runSimulation(), 5000);

    this.timer = setInterval(() => {
      void this.runSimulation();
    }, intervalSec * 1000);
  }

  onModuleDestroy() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private async initSimulatorSource() {
    try {
      // 1. 查找或创建模拟器专用的采集源
      let source = await this.prisma.collectSource.findFirst({
        where: { name: '模拟采集系统' },
      });

      if (!source) {
        source = await this.prisma.collectSource.create({
          data: {
            name: '模拟采集系统',
            type: 'OTHER',
            manager: '系统管理员',
            isActive: true,
            remarks: '系统内置数据模拟源',
          },
        });
      }

      // 2. 检查并为该源创建默认凭证（如果不存在）
      const credentialCount = await this.prisma.collectCredential.count({
        where: { sourceId: source.id },
      });

      if (credentialCount === 0) {
        // 创建一个固定的 Token 用于模拟器，例如 "simulator-token-secret-123456"
        const plainToken = 'simulator-token-secret-123456';
        const tokenHash = crypto.createHash('sha256').update(plainToken).digest('hex');
        await this.prisma.collectCredential.create({
          data: {
            sourceId: source.id,
            tokenHash,
            isActive: true,
          },
        });
        this.logger.log('已自动生成模拟采集源 API 凭证');
      }

      // 3. 扫描所有活跃的带 meterId 计量点，自动建立映射
      const activePoints = await this.prisma.measurePoint.findMany({
        where: { meterId: { not: null }, isActive: true },
      });

      for (const mp of activePoints) {
        await this.prisma.collectSourceMap.upsert({
          where: {
            sourceId_externalMeterId: {
              sourceId: source.id,
              externalMeterId: mp.meterId!,
            },
          },
          update: {
            measurePointId: mp.id,
            isActive: true,
          },
          create: {
            sourceId: source.id,
            measurePointId: mp.id,
            externalMeterId: mp.meterId!,
            isActive: true,
          },
        });
      }

      return source;
    } catch (error) {
      this.logger.error('初始化模拟采集源及映射失败：', error);
      return null;
    }
  }

  async runSimulation() {
    this.logger.log('开始执行自动能耗采集数据模拟...');
    try {
      const source = await this.initSimulatorSource();
      if (!source) {
        this.logger.warn('模拟采集源未就绪，跳过本次模拟。');
        return;
      }

      // 1. 获取所有绑定了 meterId 且活跃的物理计量点
      const measurePoints = await this.prisma.measurePoint.findMany({
        where: { meterId: { not: null }, isActive: true },
        include: { energyType: true },
      });

      if (measurePoints.length === 0) {
        this.logger.log('未找到需要进行模拟自动采集的活跃计量点 (meterId 不为空)');
        return;
      }

      // 2. 获取系统的任一管理员账号作为录入人
      const adminUser = await this.prisma.user.findFirst({
        where: { username: 'admin' },
      });
      const userId = adminUser?.id || 'system-simulator';

      const now = new Date();
      const currentHour = now.getHours();

      // 昼夜用能正弦波波动律 (在14:00达到用电高峰，03:00低谷)
      const dailyFluctuation = Math.sin(((currentHour - 8) / 24) * 2 * Math.PI);

      let count = 0;

      for (const mp of measurePoints) {
        let baseValue = 10.0;
        let noise = 1.0;

        // 根据能源品类设置合理的基线值与随机噪音
        switch (mp.energyType.code) {
          case 'ELEC':
            baseValue = 150.0;
            noise = 15.0;
            break;
          case 'GAS':
            baseValue = 50.0;
            noise = 5.0;
            break;
          case 'WATER':
            baseValue = 8.0;
            noise = 0.8;
            break;
          case 'STEAM':
            baseValue = 30.0;
            noise = 3.0;
            break;
          case 'COAL':
            baseValue = 25.0;
            noise = 2.5;
            break;
          case 'DIESEL':
            baseValue = 15.0;
            noise = 1.5;
            break;
          default:
            baseValue = 10.0;
            noise = 1.0;
        }

        // 生成最终的原始读数 (底数 + 昼夜规律波动 + 随机白噪音)
        const hourFactor = dailyFluctuation * baseValue * 0.2;
        const randomNoise = (Math.random() - 0.5) * noise;
        const rawValue = Math.max(0.1, Number((baseValue + hourFactor + randomNoise).toFixed(4)));

        await this.instrumentService.submitReading(
          {
            meterId: mp.meterId!,
            rawValue,
            timestamp: now.toISOString(),
            remarks: '模拟源自动定时上报数据',
          },
          userId,
          '127.0.0.1',
          source.id,
        );
        count++;
      }

      this.logger.log(`成功模拟生成并插入了 ${count} 条仪表的自动采集记录`);
    } catch (error) {
      this.logger.error('自动采集数据模拟运行失败：', error);
    }
  }
}
