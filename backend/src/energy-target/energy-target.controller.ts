import { Controller, Post, Body, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { EnergyTargetService } from './energy-target.service';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { RoleCode } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthUser } from '../auth/strategies/jwt.strategy';

@ApiTags('EnergyTarget')
@ApiBearerAuth('JWT')
@Controller('energy-targets')
@UseGuards(RolesGuard)
export class EnergyTargetController {
  constructor(private readonly energyTargetService: EnergyTargetService) {}

  @Post()
  @Roles(RoleCode.ADMIN, RoleCode.ORG_MANAGER)
  @ApiOperation({ summary: '下发/更新节能目标（ADMIN 或 ORG_MANAGER）' })
  async upsertTarget(@Body() body: any, @CurrentUser() user: any) {
    return this.energyTargetService.upsertTarget({
      orgUnitId: body.orgUnitId,
      energyTypeId: body.energyTypeId,
      periodType: body.periodType,
      period: body.period,
      targetValue: Number(body.targetValue),
      targetTce: Number(body.targetTce || 0),
      userId: user?.id || 'system-admin',
      orgScopeIds: user?.orgScopeIds,
    });
  }

  @Get('completion')
  @ApiOperation({ summary: '查询目标完成进度' })
  async getTargetCompletion(
    @Query('orgUnitId') orgUnitId: string,
    @Query('includeChildren') includeChildren: string,
    @Query('periodType') periodType: 'MONTHLY' | 'YEARLY',
    @Query('period') period: string,
    @CurrentUser() user?: AuthUser,
  ) {
    if (!orgUnitId || !periodType || !period) {
      return [];
    }
    return this.energyTargetService.getTargetCompletion({
      orgUnitId,
      includeChildren: includeChildren === 'true',
      periodType,
      period,
      orgScopeIds: user?.orgScopeIds,
    });
  }
}
