import { Body, Controller, Delete, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AlertService } from './alert.service';
import { CreateAlertRuleDto } from './dto/create-alert-rule.dto';
import { UpdateAlertRuleDto } from './dto/update-alert-rule.dto';
import { HandleAlertRecordDto } from './dto/handle-alert-record.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthUser } from '../auth/strategies/jwt.strategy';
import { AlertLevel, AlertStatus, RoleCode } from '@prisma/client';

@ApiTags('Alert')
@ApiBearerAuth('JWT')
@Controller()
@UseGuards(RolesGuard)
export class AlertController {
  constructor(private readonly alertService: AlertService) {}

  // === 预警规则 (AlertRule) 接口 ===

  @Get('alert-rules')
  @ApiOperation({ summary: 'Get all alert rules' })
  async findAllRules(@Query('orgUnitId') orgUnitId?: string, @CurrentUser() user?: AuthUser) {
    return this.alertService.findAllRules({ orgUnitId, orgScopeIds: user?.orgScopeIds });
  }

  @Post('alert-rules')
  @Roles(RoleCode.ADMIN, RoleCode.ENERGY_OFFICER, RoleCode.ORG_MANAGER)
  @ApiOperation({ summary: 'Create or replace an alert rule (ADMIN/ORG_MANAGER/ENERGY_OFFICER only)' })
  async createRule(@Body() dto: CreateAlertRuleDto, @CurrentUser() user: AuthUser) {
    return this.alertService.upsertRule(dto, user.id, user.orgScopeIds);
  }

  @Put('alert-rules/:id')
  @Roles(RoleCode.ADMIN, RoleCode.ENERGY_OFFICER, RoleCode.ORG_MANAGER)
  @ApiOperation({ summary: 'Update an alert rule (ADMIN/ORG_MANAGER/ENERGY_OFFICER only)' })
  async updateRule(
    @Param('id') id: string,
    @Body() dto: UpdateAlertRuleDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.alertService.updateRule(id, dto, user.orgScopeIds);
  }

  @Delete('alert-rules/:id')
  @Roles(RoleCode.ADMIN, RoleCode.ENERGY_OFFICER, RoleCode.ORG_MANAGER)
  @ApiOperation({ summary: 'Delete an alert rule (ADMIN/ORG_MANAGER/ENERGY_OFFICER only)' })
  async removeRule(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.alertService.removeRule(id, user.orgScopeIds);
  }

  // === 预警记录 (AlertRecord) 接口 ===

  @Get('alert-records')
  @ApiOperation({ summary: 'Get all alert records' })
  async findAllRecords(
    @Query('orgUnitId') orgUnitId?: string,
    @Query('status') status?: AlertStatus,
    @Query('level') level?: AlertLevel,
    @Query('includeChildren') includeChildren?: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.alertService.findAllRecords({
      orgUnitId,
      status,
      level,
      includeChildren,
      orgScopeIds: user?.orgScopeIds,
    });
  }

  @Post('alert-records/:id/handle')
  @Roles(RoleCode.ADMIN, RoleCode.ENERGY_OFFICER, RoleCode.ORG_MANAGER)
  @ApiOperation({ summary: 'Handle/Resolve an alert record (ADMIN/ORG_MANAGER/ENERGY_OFFICER only)' })
  async handleRecord(
    @Param('id') id: string,
    @Body() dto: HandleAlertRecordDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.alertService.handleRecord(id, dto, user.id, user.orgScopeIds);
  }
}
