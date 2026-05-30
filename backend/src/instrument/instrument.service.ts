import { Injectable, OnModuleInit, OnModuleDestroy, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AlertService } from '../alert/alert.service';
import { SubmitReadingDto } from './dto/submit-reading.dto';
import { CreateCollectSourceDto } from './dto/create-collect-source.dto';
import { CreateSourceMapDto } from './dto/create-source-map.dto';
import { CreateCredentialDto } from './dto/create-credential.dto';
import { PeriodType, RecordStatus, CollectSourceType, CollectInboundStatus, AlertLevel, AlertStatus } from '@prisma/client';
import * as crypto from 'crypto';

@Injectable()
export class InstrumentService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(InstrumentService.name);
  private missingCheckTimer: NodeJS.Timeout | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly alertService: AlertService,
  ) {}

  onModuleInit() {
    if (process.env.NODE_ENV === 'test') {
      this.logger.log('测试环境：数据质量与缺失检查定时器已关闭');
      return;
    }
    // 延迟 10 秒后执行首次缺失检查
    setTimeout(() => void this.checkDataMissing(), 10000);
    // 每小时运行一次 (3600 秒)
    this.missingCheckTimer = setInterval(() => {
      void this.checkDataMissing();
    }, 60 * 60 * 1000);
    this.logger.log('数据质量与缺失监测定时任务已启动，周期 1 小时');
  }

  onModuleDestroy() {
    if (this.missingCheckTimer) {
      clearInterval(this.missingCheckTimer);
      this.missingCheckTimer = null;
    }
  }

  // ============================================================
  // 接入源管理 CRUD 业务逻辑
  // ============================================================

  async createSource(dto: CreateCollectSourceDto) {
    return this.prisma.collectSource.create({
      data: {
        name: dto.name,
        type: dto.type,
        manager: dto.manager,
        remarks: dto.remarks,
        isActive: true,
      },
    });
  }

  async listSources() {
    return this.prisma.collectSource.findMany({
      include: {
        credentials: { select: { id: true, expireAt: true, isActive: true, createdAt: true } },
        sourceMaps: { include: { measurePoint: { select: { id: true, code: true, name: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async toggleSourceStatus(id: string, isActive: boolean) {
    const source = await this.prisma.collectSource.findUnique({ where: { id } });
    if (!source) throw new NotFoundException(`未找到ID为 ${id} 的采集源`);

    return this.prisma.collectSource.update({
      where: { id },
      data: { isActive },
    });
  }

  async createCredential(sourceId: string, dto: CreateCredentialDto) {
    const source = await this.prisma.collectSource.findUnique({ where: { id: sourceId } });
    if (!source) throw new NotFoundException(`未找到ID为 ${sourceId} 的采集源`);

    // 1. 生成 32 字节随机明文 Token
    const plainToken = crypto.randomBytes(32).toString('hex');
    // 2. 计算 SHA-256 哈希值
    const tokenHash = crypto.createHash('sha256').update(plainToken).digest('hex');

    // 3. 禁用该采集源下的其他历史凭证 (轮换逻辑：旧的自动失效)
    await this.prisma.collectCredential.updateMany({
      where: { sourceId, isActive: true },
      data: { isActive: false },
    });

    // 4. 保存新凭证到数据库
    await this.prisma.collectCredential.create({
      data: {
        sourceId,
        tokenHash,
        expireAt: dto.expireAt ? new Date(dto.expireAt) : null,
        isActive: true,
      },
    });

    // 5. 将明文 Token 返回给用户（仅此一次显示）
    return {
      sourceId,
      plainToken,
      remarks: '请务必妥善保管此 Token，丢失后无法找回，只能重新生成轮换！',
    };
  }

  async createSourceMap(sourceId: string, dto: CreateSourceMapDto) {
    const source = await this.prisma.collectSource.findUnique({ where: { id: sourceId } });
    if (!source) throw new NotFoundException(`未找到ID为 ${sourceId} 的采集源`);

    const measurePoint = await this.prisma.measurePoint.findUnique({ where: { id: dto.measurePointId } });
    if (!measurePoint) throw new NotFoundException(`未找到ID为 ${dto.measurePointId} 的计量点`);

    return this.prisma.collectSourceMap.upsert({
      where: {
        sourceId_externalMeterId: {
          sourceId,
          externalMeterId: dto.externalMeterId,
        },
      },
      update: {
        measurePointId: dto.measurePointId,
        isActive: true,
      },
      create: {
        sourceId,
        measurePointId: dto.measurePointId,
        externalMeterId: dto.externalMeterId,
        isActive: true,
      },
    });
  }

  async toggleMapStatus(mapId: string, isActive: boolean) {
    const map = await this.prisma.collectSourceMap.findUnique({ where: { id: mapId } });
    if (!map) throw new NotFoundException(`未找到ID为 ${mapId} 的仪表映射`);

    return this.prisma.collectSourceMap.update({
      where: { id: mapId },
      data: { isActive },
    });
  }

  // ============================================================
  // 核心数据接收接口 (包含双重隔离 + 6重校验 + 接收日志 + 质量缓存)
  // ============================================================

  async submitReading(dto: SubmitReadingDto, userId: string, ipAddress?: string, sourceId?: string) {
    let measurePoint: any = null;
    let mapRecord: any = null;

    // 1. 映射路由关系比对
    if (sourceId) {
      mapRecord = await this.prisma.collectSourceMap.findUnique({
        where: {
          sourceId_externalMeterId: {
            sourceId,
            externalMeterId: dto.meterId,
          },
        },
        include: { measurePoint: { include: { energyType: true, inputUnit: true, orgUnit: true } } },
      });
      if (mapRecord) {
        measurePoint = mapRecord.measurePoint;
      }
    }

    // 向下兼容兜底比对
    if (!measurePoint) {
      measurePoint = await this.prisma.measurePoint.findFirst({
        where: { meterId: dto.meterId, isActive: true },
        include: { energyType: true, inputUnit: true, orgUnit: true },
      });
    }

    // 没找到任何匹配的物理计量点
    if (!measurePoint) {
      const errMsg = `未找到仪表编号为 ${dto.meterId} 的计量点`;
      await this.logInbound(CollectInboundStatus.FAIL, dto, ipAddress, sourceId, dto.meterId, `ERR_MAPPING_NOT_FOUND: ${errMsg}`);
      throw new NotFoundException(errMsg);
    }

    // 2. 双重隔离：检查单表映射是否被手动暂停接收
    if (mapRecord && !mapRecord.isActive) {
      const errMsg = `仪表 ${dto.meterId} 映射处于暂停接收状态`;
      
      // 单表暂停接收时，创建 isVoid: true 的已作废记录，不进行聚合计算
      const timestamp = new Date(dto.timestamp);
      const period = measurePoint.collectCycle === 'MONTHLY'
        ? `${timestamp.getFullYear()}-${String(timestamp.getMonth() + 1).padStart(2, '0')}`
        : timestamp.toISOString().slice(0, 10);
      
      await this.prisma.energyRecord.create({
        data: {
          measurePointId: measurePoint.id,
          orgUnitId: measurePoint.orgUnitId,
          energyTypeId: measurePoint.energyTypeId,
          periodType: measurePoint.collectCycle === 'MONTHLY' ? PeriodType.MONTHLY : PeriodType.DAILY,
          period,
          rawValue: dto.rawValue,
          rawUnit: measurePoint.inputUnit.unitCode,
          value: dto.rawValue * measurePoint.inputUnit.toStandardFactor,
          unit: measurePoint.energyType.standardUnit,
          tceValue: (dto.rawValue * measurePoint.inputUnit.toStandardFactor * measurePoint.energyType.tceFactorRef) / 1000,
          dataSource: 'AUTO',
          status: RecordStatus.VOID,
          isVoid: true,
          createdBy: userId,
          remarks: '采集源映射已禁用：接收后自动作废',
        },
      });

      await this.logInbound(CollectInboundStatus.DUPLICATE, dto, ipAddress, sourceId, dto.meterId, `ERR_MEMBER_VOID: ${errMsg}`);
      return { success: true, message: '仪表已被手动禁用，读数记录并作废，不参与计算聚合。' };
    }

    // 3. 确定周期类型与周期值
    const timestamp = new Date(dto.timestamp);
    const collectCycle = measurePoint.collectCycle;
    let periodType: PeriodType = collectCycle === 'MONTHLY' ? PeriodType.MONTHLY : PeriodType.DAILY;
    let period = periodType === PeriodType.MONTHLY
      ? `${timestamp.getFullYear()}-${String(timestamp.getMonth() + 1).padStart(2, '0')}`
      : timestamp.toISOString().slice(0, 10);

    const dateStr = new Date().toISOString().slice(0, 10);

    // 4. 6 重数据校验与处理

    // (1) 时间乱序校验 — 拒绝接收早于数据库最后一次更新时间的自动数据
    const lastRecord = await this.prisma.energyRecord.findFirst({
      where: { measurePointId: measurePoint.id, dataSource: 'AUTO', isVoid: false },
      orderBy: { period: 'desc' },
      select: { period: true },
    });
    if (lastRecord && period < lastRecord.period) {
      const errMsg = `拒绝乱序覆盖：上报周期 ${period} 早于计量点最后成功周期 ${lastRecord.period}`;
      await this.logInbound(CollectInboundStatus.FAIL, dto, ipAddress, sourceId, dto.meterId, `ERR_OUT_OF_ORDER: ${errMsg}`);
      await this.updateQualityStats(measurePoint.id, dateStr, { anomalyCount: 1 });
      throw new BadRequestException(errMsg);
    }

    // (2) 单位匹配与自动折换校验
    let standardValue = dto.rawValue;
    if (dto.rawUnit && dto.rawUnit !== measurePoint.inputUnit.unitCode) {
      // 查 UnitConversion 是否有匹配换算
      const conversion = await this.prisma.unitConversion.findFirst({
        where: { energyTypeId: measurePoint.energyTypeId, unitCode: dto.rawUnit, isActive: true },
      });
      if (!conversion) {
        const errMsg = `单位不匹配且无换算公式：接收单位为 ${dto.rawUnit}，计量点要求录入单位为 ${measurePoint.inputUnit.unitCode}`;
        await this.logInbound(CollectInboundStatus.FAIL, dto, ipAddress, sourceId, dto.meterId, `ERR_UNIT_UNSUPPORTED: ${errMsg}`);
        await this.updateQualityStats(measurePoint.id, dateStr, { anomalyCount: 1 });
        throw new BadRequestException(errMsg);
      }
      standardValue = dto.rawValue * conversion.toStandardFactor;
    } else {
      standardValue = dto.rawValue * measurePoint.inputUnit.toStandardFactor;
    }

    const value = standardValue;
    const tceValue = (value * measurePoint.energyType.tceFactorRef) / 1000;

    // (3) 重复拦截与覆盖判定
    const existing = await this.prisma.energyRecord.findUnique({
      where: {
        measurePointId_periodType_period: {
          measurePointId: measurePoint.id,
          periodType,
          period,
        },
      },
    });

    // 默认如果已确认的记录由于结算月结被锁定（我们假定备注或状态无法修改即为锁定），一期通过唯一键限制覆盖。
    // 在这里由于没有硬编码锁定表，我们允许自动采集覆盖已有的，但需检查 status 是否为 CONFIRMED (若是则同步触发 stats 反向更新)。
    
    // (4) 零值校验拦截 — 若为总表且数值为 0，标记为 PENDING 并报警，不参与聚合
    if (measurePoint.isMainMeter && dto.rawValue === 0) {
      const errMsg = `物理总表 ${dto.meterId} 读数为 0，系统判定为零值异常，数据已挂起待审。`;
      
      await this.prisma.energyRecord.upsert({
        where: {
          measurePointId_periodType_period: {
            measurePointId: measurePoint.id,
            periodType,
            period,
          },
        },
        update: {
          rawValue: dto.rawValue,
          rawUnit: dto.rawUnit || measurePoint.inputUnit.unitCode,
          value: 0,
          tceValue: 0,
          dataSource: 'AUTO',
          status: RecordStatus.PENDING,
          remarks: '零值校验拦截挂起待审',
        },
        create: {
          measurePointId: measurePoint.id,
          orgUnitId: measurePoint.orgUnitId,
          energyTypeId: measurePoint.energyTypeId,
          periodType,
          period,
          rawValue: dto.rawValue,
          rawUnit: dto.rawUnit || measurePoint.inputUnit.unitCode,
          value: 0,
          unit: measurePoint.energyType.standardUnit,
          tceValue: 0,
          dataSource: 'AUTO',
          status: RecordStatus.PENDING,
          createdBy: userId,
          remarks: '零值校验拦截挂起待审',
        },
      });

      // 触发数据零值报警
      await this.triggerQualityAlert(measurePoint, '零值异常', `仪表 [${measurePoint.name}] 读数异常归零，疑似传感器故障。`, AlertLevel.CRITICAL);
      await this.logInbound(CollectInboundStatus.SUCCESS, dto, ipAddress, sourceId, dto.meterId, 'ERR_ZERO_VALUE: 触发零值拦截限制，转待核查');
      await this.updateQualityStats(measurePoint.id, dateStr, { anomalyCount: 1, pendingReviewCount: 1 });
      return { success: true, message: '触发零值警告，数据已挂起待审，不参与累加计算。' };
    }

    // (5) 突增突降异常校验
    const isAnomaly = await this.checkSpikeAnomaly(measurePoint, periodType, period, value);
    if (isAnomaly) {
      const errMsg = `数据触发突增/突降限额判定，数据已转为待审。`;
      
      await this.prisma.energyRecord.upsert({
        where: {
          measurePointId_periodType_period: {
            measurePointId: measurePoint.id,
            periodType,
            period,
          },
        },
        update: {
          rawValue: dto.rawValue,
          rawUnit: dto.rawUnit || measurePoint.inputUnit.unitCode,
          value,
          tceValue,
          dataSource: 'AUTO',
          status: RecordStatus.PENDING,
          remarks: '突增突降校验拦截转待审',
        },
        create: {
          measurePointId: measurePoint.id,
          orgUnitId: measurePoint.orgUnitId,
          energyTypeId: measurePoint.energyTypeId,
          periodType,
          period,
          rawValue: dto.rawValue,
          rawUnit: dto.rawUnit || measurePoint.inputUnit.unitCode,
          value,
          unit: measurePoint.energyType.standardUnit,
          tceValue,
          dataSource: 'AUTO',
          status: RecordStatus.PENDING,
          createdBy: userId,
          remarks: '突增突降校验拦截转待审',
        },
      });

      await this.logInbound(CollectInboundStatus.SUCCESS, dto, ipAddress, sourceId, dto.meterId, 'ERR_SPIKE_LIMIT: 突增突降超限转待审');
      await this.updateQualityStats(measurePoint.id, dateStr, { anomalyCount: 1, pendingReviewCount: 1 });
      return { success: true, message: '触发突增突降阈值，数据已转待审核。' };
    }

    // 5. 校验完全通过，执行常规入库
    let updatedRecord: any;
    if (existing) {
      updatedRecord = await this.prisma.energyRecord.update({
        where: { id: existing.id },
        data: {
          rawValue: dto.rawValue,
          rawUnit: dto.rawUnit || measurePoint.inputUnit.unitCode,
          value,
          tceValue,
          dataSource: 'AUTO',
          status: RecordStatus.CONFIRMED,
          remarks: dto.remarks || '仪表自动采集更新',
          createdAt: new Date(),
        },
      });
    } else {
      updatedRecord = await this.prisma.energyRecord.create({
        data: {
          measurePointId: measurePoint.id,
          orgUnitId: measurePoint.orgUnitId,
          energyTypeId: measurePoint.energyTypeId,
          periodType,
          period,
          rawValue: dto.rawValue,
          rawUnit: dto.rawUnit || measurePoint.inputUnit.unitCode,
          value,
          unit: measurePoint.energyType.standardUnit,
          tceValue,
          dataSource: 'AUTO',
          status: RecordStatus.CONFIRMED,
          createdBy: userId,
          confirmedBy: userId,
          confirmedAt: new Date(),
          remarks: dto.remarks || '仪表自动采集',
        },
      });
    }

    // 触发 Stats 日聚合更新与突增预警
    await this.syncStats(measurePoint.orgUnitId, measurePoint.energyTypeId, periodType, period);
    
    // 更新监控质量缓存
    await this.updateQualityStats(measurePoint.id, dateStr, { actualCount: 1 });
    await this.logInbound(CollectInboundStatus.SUCCESS, dto, ipAddress, sourceId, dto.meterId);

    return updatedRecord;
  }

  // ============================================================
  // 数据缺失排查与自动预警生成定时任务
  // ============================================================

  async checkDataMissing() {
    this.logger.log('执行数据质量与缺失扫描定时检查...');
    try {
      const dateStr = new Date().toISOString().slice(0, 10);
      
      // 1. 扫描所有活跃的自动采集计量点
      const points = await this.prisma.measurePoint.findMany({
        where: { meterId: { not: null }, isActive: true },
        include: { orgUnit: true },
      });

      for (const point of points) {
        // 2. 查找最近一次 SUCCESS 上报时间
        const lastLog = await this.prisma.collectInboundLog.findFirst({
          where: { externalMeterId: point.meterId, status: CollectInboundStatus.SUCCESS },
          orderBy: { receivedAt: 'desc' },
          select: { receivedAt: true },
        });

        const lastReadingTime = lastLog ? lastLog.receivedAt : point.createdAt;
        const missingMinutes = Math.floor((Date.now() - new Date(lastReadingTime).getTime()) / 60000);

        // 3. 更新缓存表
        await this.prisma.collectQualityStats.upsert({
          where: { measurePointId_date: { measurePointId: point.id, date: dateStr } },
          update: { consecutiveMissingMinutes: missingMinutes },
          create: {
            measurePointId: point.id,
            date: dateStr,
            expectedCount: point.collectCycle === 'HOURLY' ? new Date().getHours() + 1 : 1,
            actualCount: 0,
            completionRate: 0.0,
            consecutiveMissingMinutes: missingMinutes,
          },
        });

        // 4. 判定是否失联超时（采集周期 2 倍）
        let thresholdMinutes = 2880; // DAILY 默认 48 小时
        if (point.collectCycle === 'HOURLY') thresholdMinutes = 120; // HOURLY 2 小时
        else if (point.collectCycle === 'MONTHLY') thresholdMinutes = 30 * 24 * 60 * 2; // MONTHLY 2个月

        if (missingMinutes > thresholdMinutes) {
          const alertLevel = missingMinutes > 24 * 60 ? AlertLevel.CRITICAL : AlertLevel.WARNING;
          await this.triggerQualityAlert(
            point,
            '数据缺失',
            `仪表 [${point.name}] 已连续缺失上报 ${missingMinutes} 分钟，请检查物理网关通信。`,
            alertLevel,
          );
        }
      }
    } catch (e) {
      this.logger.error('缺失数据定时任务扫描失败：', e);
    }
  }

  // ============================================================
  // 数据质量监控状态看板接口适配
  // ============================================================

  async getStatus(orgUnitId?: string, orgScopeIds?: string[]) {
    const measurePointFilter: any = { meterId: { not: null }, isActive: true };

    if (orgScopeIds && orgScopeIds.length > 0) {
      if (orgUnitId) {
        if (!orgScopeIds.includes(orgUnitId)) return [];
        measurePointFilter.orgUnitId = orgUnitId;
      } else {
        measurePointFilter.orgUnitId = { in: orgScopeIds };
      }
    } else if (orgUnitId) {
      measurePointFilter.orgUnitId = orgUnitId;
    }

    const points = await this.prisma.measurePoint.findMany({
      where: measurePointFilter,
      include: { orgUnit: { select: { id: true, name: true } } },
      orderBy: { code: 'asc' },
    });

    const dateStr = new Date().toISOString().slice(0, 10);

    const statusList = await Promise.all(
      points.map(async (point) => {
        // 查最后一次采集数据
        const lastRecord = await this.prisma.energyRecord.findFirst({
          where: { measurePointId: point.id, dataSource: 'AUTO', isVoid: false },
          orderBy: { period: 'desc' },
          select: { period: true, value: true, createdAt: true },
        });

        // 查今日质量统计
        const stats = await this.prisma.collectQualityStats.findUnique({
          where: { measurePointId_date: { measurePointId: point.id, date: dateStr } },
        });

        // 计算当前小时的预期数
        const hour = new Date().getHours() + 1;
        const expectedCount = stats?.expectedCount || (point.collectCycle === 'HOURLY' ? hour : 1);
        const actualCount = stats?.actualCount || 0;
        const rate = stats?.completionRate || (expectedCount > 0 ? Number(((actualCount / expectedCount) * 100).toFixed(2)) : 0);

        return {
          measurePointId: point.id,
          measurePointCode: point.code,
          measurePointName: point.name,
          meterId: point.meterId,
          orgUnitName: point.orgUnit.name,
          collectCycle: point.collectCycle,
          lastReadingTime: lastRecord?.createdAt || null,
          lastPeriod: lastRecord?.period || null,
          lastValue: lastRecord?.value || null,
          
          // 适配新质量监测指标
          expectedCount,
          actualCount,
          completionRate: rate,
          anomalyCount: stats?.anomalyCount || 0,
          pendingReviewCount: stats?.pendingReviewCount || 0,
          consecutiveMissingMinutes: stats?.consecutiveMissingMinutes || 0,
          isOnline: lastRecord
            ? Date.now() - new Date(lastRecord.createdAt).getTime() < 24 * 60 * 60 * 1000
            : false,
        };
      }),
    );

    return statusList;
  }

  async getReadings(query: any) {
    // 保持一期原样，直接读取 AUTO 类型的 EnergyRecord，但过滤掉作废记录
    const where: any = { dataSource: 'AUTO', isVoid: false };

    if (query.measurePointId) {
      where.measurePointId = query.measurePointId;
    } else if (query.meterId) {
      const point = await this.prisma.measurePoint.findFirst({
        where: { meterId: query.meterId, isActive: true },
        select: { id: true },
      });
      if (point) where.measurePointId = point.id;
    }

    if (query.startDate || query.endDate) {
      where.period = {};
      if (query.startDate) where.period.gte = query.startDate;
      if (query.endDate) where.period.lte = query.endDate;
    }

    return this.prisma.energyRecord.findMany({
      where,
      include: {
        measurePoint: { select: { id: true, code: true, name: true, meterId: true } },
        orgUnit: { select: { id: true, name: true } },
        energyType: { select: { id: true, name: true, standardUnit: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: query.limit || 100,
    });
  }

  async getInboundLogs(query: any) {
    const where: any = {};
    if (query.status) {
      where.status = query.status;
    }
    if (query.meterId) {
      where.externalMeterId = { contains: query.meterId, mode: 'insensitive' };
    }

    const page = Math.max(1, Number(query.page || 1));
    const limit = Math.max(1, Number(query.limit || 10));
    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      this.prisma.collectInboundLog.findMany({
        where,
        orderBy: { receivedAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.collectInboundLog.count({ where }),
    ]);

    return { data, total };
  }

  // ============================================================
  // 私有辅助处理方法
  // ============================================================

  private async logInbound(
    status: CollectInboundStatus,
    payload: any,
    ipAddress?: string,
    sourceId?: string,
    externalMeterId?: string,
    errorMessage?: string,
  ) {
    try {
      let sourceName: string | null = null;
      if (sourceId) {
        const src = await this.prisma.collectSource.findUnique({ where: { id: sourceId }, select: { name: true } });
        sourceName = src?.name || null;
      }
      await this.prisma.collectInboundLog.create({
        data: {
          status,
          payload: payload as any,
          ipAddress,
          sourceId,
          sourceName,
          externalMeterId,
          errorMessage,
        },
      });
    } catch (e) {
      this.logger.error('写入采集接收日志失败：', e);
    }
  }

  private async updateQualityStats(
    measurePointId: string,
    dateStr: string,
    metrics: { actualCount?: number; anomalyCount?: number; pendingReviewCount?: number },
  ) {
    try {
      const mp = await this.prisma.measurePoint.findUnique({ where: { id: measurePointId } });
      if (!mp) return;

      const hour = new Date().getHours() + 1;
      const expectedCount = mp.collectCycle === 'HOURLY' ? hour : 1;

      const existing = await this.prisma.collectQualityStats.findUnique({
        where: { measurePointId_date: { measurePointId, date: dateStr } },
      });

      const newExpected = existing ? Math.max(existing.expectedCount, expectedCount) : expectedCount;
      const newActual = (existing?.actualCount || 0) + (metrics.actualCount || 0);
      const rate = newExpected > 0 ? Number(((newActual / newExpected) * 100).toFixed(2)) : 0;

      await this.prisma.collectQualityStats.upsert({
        where: { measurePointId_date: { measurePointId, date: dateStr } },
        update: {
          expectedCount: newExpected,
          actualCount: { increment: metrics.actualCount || 0 },
          completionRate: rate,
          anomalyCount: { increment: metrics.anomalyCount || 0 },
          pendingReviewCount: { increment: metrics.pendingReviewCount || 0 },
        },
        create: {
          measurePointId,
          date: dateStr,
          expectedCount: newExpected,
          actualCount: metrics.actualCount || 0,
          completionRate: rate,
          anomalyCount: metrics.anomalyCount || 0,
          pendingReviewCount: metrics.pendingReviewCount || 0,
          consecutiveMissingMinutes: 0,
        },
      });
    } catch (e) {
      this.logger.error('更新采集质量缓存失败：', e);
    }
  }

  private async checkSpikeAnomaly(measurePoint: any, periodType: PeriodType, period: string, currentValue: number): Promise<boolean> {
    const rule = await this.prisma.alertRule.findUnique({
      where: { orgUnitId_energyTypeId: { orgUnitId: measurePoint.orgUnitId, energyTypeId: measurePoint.energyTypeId } },
    });
    if (!rule || !rule.isActive) return false;

    const historyStats = await this.prisma.energyStats.findMany({
      where: { orgUnitId: measurePoint.orgUnitId, energyTypeId: measurePoint.energyTypeId, periodType, period: { lt: period } },
      select: { totalValue: true },
    });
    if (historyStats.length === 0) return false;

    const sum = historyStats.reduce((acc, stat) => acc + stat.totalValue, 0);
    const average = sum / historyStats.length;
    if (average <= 0) return false;

    // 突增超限检测
    if (rule.thresholdIncrease > 0 && currentValue > average * rule.thresholdIncrease) {
      await this.triggerQualityAlert(
        measurePoint,
        '异常采集-突增',
        `仪表 [${measurePoint.name}] 读数发生突增异常。当前读数 ${currentValue.toFixed(2)}，历史均值 ${average.toFixed(2)}，超出设置的突增限额 ${rule.thresholdIncrease} 倍。`,
        AlertLevel.WARNING,
      );
      return true;
    }
    // 突降跌幅超限检测
    if (rule.thresholdDecrease > 0 && currentValue < average * rule.thresholdDecrease) {
      await this.triggerQualityAlert(
        measurePoint,
        '异常采集-突降',
        `仪表 [${measurePoint.name}] 读数发生突降异常。当前读数 ${currentValue.toFixed(2)}，历史均值 ${average.toFixed(2)}，已跌破设置的突降限额 ${rule.thresholdDecrease} 比例。`,
        AlertLevel.WARNING,
      );
      return true;
    }

    return false;
  }

  private async triggerQualityAlert(measurePoint: any, typeName: string, message: string, level: AlertLevel) {
    try {
      // 1. 获取或创建组织品类规则（为质量检测提供 rule 外键绑定）
      let rule = await this.prisma.alertRule.findUnique({
        where: {
          orgUnitId_energyTypeId: {
            orgUnitId: measurePoint.orgUnitId,
            energyTypeId: measurePoint.energyTypeId,
          },
        },
      });

      if (!rule) {
        // 自动产生默认规则，由系统管理托管
        rule = await this.prisma.alertRule.create({
          data: {
            orgUnitId: measurePoint.orgUnitId,
            energyTypeId: measurePoint.energyTypeId,
            thresholdIncrease: 3.0,
            thresholdDecrease: 0.2,
            isActive: true,
            createdBy: 'system-governance',
          },
        });
      }

      const description = `[${typeName}] ${message}`;

      // 2. 去重校验：如果已存在 OPEN 状态的当前计量点同类告警，则仅更新
      const existing = await this.prisma.alertRecord.findFirst({
        where: {
          ruleId: rule.id,
          measurePointId: measurePoint.id,
          status: AlertStatus.OPEN,
          description: { contains: `[${typeName}]` },
        },
      });

      if (existing) {
        await this.prisma.alertRecord.update({
          where: { id: existing.id },
          data: {
            level,
            description,
            triggeredAt: new Date(),
          },
        });
      } else {
        await this.prisma.alertRecord.create({
          data: {
            ruleId: rule.id,
            measurePointId: measurePoint.id,
            orgUnitId: measurePoint.orgUnitId,
            level,
            description,
            status: AlertStatus.OPEN,
            triggeredAt: new Date(),
          },
        });
      }
    } catch (e) {
      this.logger.error('产生采集质量报警失败：', e);
    }
  }

  private async syncStats(orgUnitId: string, energyTypeId: string, periodType: PeriodType, period: string) {
    const activeRecords = await this.prisma.energyRecord.findMany({
      where: { orgUnitId, energyTypeId, periodType, period, status: RecordStatus.CONFIRMED, isVoid: false },
    });

    const recordCount = activeRecords.length;

    if (recordCount === 0) {
      await this.prisma.energyStats.deleteMany({ where: { orgUnitId, energyTypeId, periodType, period } });
      return;
    }

    const totalValue = activeRecords.reduce((sum, r) => sum + r.value, 0);
    const totalTce = activeRecords.reduce((sum, r) => sum + r.tceValue, 0);

    await this.prisma.energyStats.upsert({
      where: { orgUnitId_energyTypeId_periodType_period: { orgUnitId, energyTypeId, periodType, period } },
      update: { totalValue, totalTce, recordCount },
      create: { orgUnitId, energyTypeId, periodType, period, totalValue, totalTce, recordCount },
    });

    await this.alertService.checkAlerts(orgUnitId, energyTypeId, periodType, period, totalValue);
  }
}
