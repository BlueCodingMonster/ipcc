import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { EnergyAnalysisService } from './energy-analysis.service';
import { RolesGuard } from '../common/guards/roles.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthUser } from '../auth/strategies/jwt.strategy';
import { PeriodType } from '@prisma/client';

@ApiTags('EnergyAnalysis')
@ApiBearerAuth('JWT')
@Controller('energy-analysis')
@UseGuards(RolesGuard)
export class EnergyAnalysisController {
  constructor(private readonly analysisService: EnergyAnalysisService) {}

  @Get('overview')
  @ApiOperation({ summary: 'Get dashboard overview metrics' })
  async getOverview(
    @Query('orgUnitId') orgUnitId: string,
    @Query('periodType') periodType: PeriodType,
    @Query('period') period: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.analysisService.getOverviewMetrics(orgUnitId, periodType, period, user?.orgScopeIds);
  }

  @Get('trend')
  @ApiOperation({ summary: 'Get energy consumption group trends' })
  async getTrend(
    @Query('orgUnitId') orgUnitId: string,
    @Query('periodType') periodType: PeriodType,
    @Query('period') period: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.analysisService.getTrendData(orgUnitId, periodType, period, user?.orgScopeIds);
  }

  @Get('structure')
  @ApiOperation({ summary: 'Get energy structure breakdown' })
  async getStructure(
    @Query('orgUnitId') orgUnitId: string,
    @Query('periodType') periodType: PeriodType,
    @Query('period') period: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.analysisService.getStructureData(orgUnitId, periodType, period, user?.orgScopeIds);
  }

  @Get('ranking')
  @ApiOperation({ summary: 'Get sub-unit energy rankings' })
  async getRanking(
    @Query('orgUnitId') orgUnitId: string,
    @Query('periodType') periodType: PeriodType,
    @Query('period') period: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.analysisService.getRankingData(orgUnitId, periodType, period, user?.orgScopeIds);
  }
}
