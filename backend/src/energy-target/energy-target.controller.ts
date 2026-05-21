import { Controller, Post, Body, Get, Query } from '@nestjs/common';
import { EnergyTargetService } from './energy-target.service';

@Controller('energy-targets')
export class EnergyTargetController {
  constructor(private readonly energyTargetService: EnergyTargetService) {}

  @Post()
  async upsertTarget(@Body() body: any) {
    // 简单提取，因为没有做全局 Auth Guard
    const userId = body.userId || 'system-admin';
    return this.energyTargetService.upsertTarget({
      orgUnitId: body.orgUnitId,
      energyTypeId: body.energyTypeId,
      periodType: body.periodType,
      period: body.period,
      targetValue: Number(body.targetValue),
      targetTce: Number(body.targetTce || 0),
      userId,
    });
  }

  @Get('completion')
  async getTargetCompletion(
    @Query('orgUnitId') orgUnitId: string,
    @Query('includeChildren') includeChildren: string,
    @Query('periodType') periodType: 'MONTHLY' | 'YEARLY',
    @Query('period') period: string,
  ) {
    if (!orgUnitId || !periodType || !period) {
      return [];
    }
    return this.energyTargetService.getTargetCompletion({
      orgUnitId,
      includeChildren: includeChildren === 'true',
      periodType,
      period,
    });
  }
}
