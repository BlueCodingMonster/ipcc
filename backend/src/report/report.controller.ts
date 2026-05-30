import { Controller, Get, Query, UseGuards, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { ReportService } from './report.service';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { SkipResponseWrapper } from '../common/decorators/skip-response-wrapper.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthUser } from '../auth/strategies/jwt.strategy';
import { PeriodType, RoleCode } from '@prisma/client';

@ApiTags('Report')
@ApiBearerAuth('JWT')
@Controller('report')
@UseGuards(RolesGuard)
export class ReportController {
  constructor(private readonly reportService: ReportService) {}

  @Get('monthly')
  @SkipResponseWrapper()
  @Roles(RoleCode.ADMIN, RoleCode.GROUP_MANAGER, RoleCode.ORG_MANAGER, RoleCode.VIEWER)
  @ApiOperation({ summary: 'Get monthly energy report (format=excel for file download)' })
  async getMonthlyReport(
    @Res() res: Response,
    @Query('orgUnitId') orgUnitId: string,
    @Query('period') period: string,
    @Query('format') format?: string,
    @CurrentUser() user?: AuthUser,
  ) {
    const data = await this.reportService.getMonthlyReport(orgUnitId, period, user?.orgScopeIds);
    if (format === 'excel') {
      const buffer = await this.reportService.exportReportToExcel(data, 'monthly');
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(`monthly_report_${period}.xlsx`)}"`);
      return res.send(buffer);
    }
    return res.json(data);
  }

  @Get('annual')
  @SkipResponseWrapper()
  @Roles(RoleCode.ADMIN, RoleCode.GROUP_MANAGER, RoleCode.ORG_MANAGER, RoleCode.VIEWER)
  @ApiOperation({ summary: 'Get annual energy report (format=excel for file download)' })
  async getAnnualReport(
    @Res() res: Response,
    @Query('orgUnitId') orgUnitId: string,
    @Query('period') period: string,
    @Query('format') format?: string,
    @CurrentUser() user?: AuthUser,
  ) {
    const data = await this.reportService.getAnnualReport(orgUnitId, period, user?.orgScopeIds);
    if (format === 'excel') {
      const buffer = await this.reportService.exportReportToExcel(data, 'annual');
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(`annual_report_${period}.xlsx`)}"`);
      return res.send(buffer);
    }
    return res.json(data);
  }

  @Get('benchmark')
  @SkipResponseWrapper()
  @Roles(RoleCode.ADMIN, RoleCode.GROUP_MANAGER, RoleCode.ORG_MANAGER, RoleCode.VIEWER)
  @ApiOperation({ summary: 'Get energy efficiency benchmark (format=excel for file download)' })
  async getBenchmark(
    @Res() res: Response,
    @Query('orgUnitId') orgUnitId: string,
    @Query('periodType') periodType: PeriodType,
    @Query('period') period: string,
    @Query('format') format?: string,
    @CurrentUser() user?: AuthUser,
  ) {
    const data = await this.reportService.getBenchmark(orgUnitId, period, periodType, user?.orgScopeIds);
    if (format === 'excel') {
      const buffer = await this.reportService.exportReportToExcel(data, 'benchmark');
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(`benchmark_${period}.xlsx`)}"`);
      return res.send(buffer);
    }
    return res.json(data);
  }

  @Get('custom')
  @SkipResponseWrapper()
  @Roles(RoleCode.ADMIN, RoleCode.GROUP_MANAGER, RoleCode.ORG_MANAGER, RoleCode.VIEWER)
  @ApiOperation({ summary: 'Get custom report (format=excel for file download)' })
  async getCustomReport(
    @Res() res: Response,
    @Query('orgUnitId') orgUnitId: string,
    @Query('periodType') periodType: PeriodType,
    @Query('periodStart') periodStart: string,
    @Query('periodEnd') periodEnd: string,
    @Query('energyTypeId') energyTypeId?: string,
    @Query('includeChildren') includeChildren?: string,
    @Query('format') format?: string,
    @CurrentUser() user?: AuthUser,
  ) {
    const data = await this.reportService.getCustomReport({
      orgUnitId,
      periodType,
      periodStart,
      periodEnd,
      energyTypeId,
      includeChildren: includeChildren !== 'false',
      orgScopeIds: user?.orgScopeIds,
    });
    if (format === 'excel') {
      const buffer = await this.reportService.exportReportToExcel(data, 'custom');
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent('custom_report.xlsx')}"`);
      return res.send(buffer);
    }
    return res.json(data);
  }
}
