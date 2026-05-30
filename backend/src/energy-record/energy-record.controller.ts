import { Body, Controller, Delete, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { EnergyRecordService } from './energy-record.service';
import { CreateEnergyRecordDto } from './dto/create-energy-record.dto';
import { CorrectEnergyRecordDto } from './dto/correct-energy-record.dto';
import { AuditEnergyRecordDto } from './dto/audit-energy-record.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthUser } from '../auth/strategies/jwt.strategy';
import { PeriodType, RecordStatus, RoleCode } from '@prisma/client';

@ApiTags('EnergyRecord')
@ApiBearerAuth('JWT')
@Controller('energy-records')
@UseGuards(RolesGuard)
export class EnergyRecordController {
  constructor(private readonly energyRecordService: EnergyRecordService) {}

  @Get()
  @ApiOperation({ summary: 'Get energy records' })
  async findAll(
    @Query('orgUnitId') orgUnitId?: string,
    @Query('energyTypeId') energyTypeId?: string,
    @Query('periodType') periodType?: PeriodType,
    @Query('period') period?: string,
    @Query('status') status?: RecordStatus,
    @Query('includeChildren') includeChildren?: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.energyRecordService.findAll({
      orgUnitId,
      energyTypeId,
      periodType,
      period,
      status,
      includeChildren,
      orgScopeIds: user?.orgScopeIds,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get energy record details (includes CorrectionLogs)' })
  async findOne(@Param('id') id: string) {
    return this.energyRecordService.findOne(id);
  }

  @Post()
  @Roles(RoleCode.ADMIN, RoleCode.ENERGY_OFFICER, RoleCode.ORG_MANAGER)
  @ApiOperation({ summary: 'Create an energy consumption record (ENERGY_OFFICER/ORG_MANAGER/ADMIN only)' })
  async create(@Body() dto: CreateEnergyRecordDto, @CurrentUser() user: AuthUser) {
    return this.energyRecordService.create(dto, user.id, user.orgScopeIds);
  }

  @Put(':id/correct')
  @Roles(RoleCode.ADMIN, RoleCode.ENERGY_OFFICER, RoleCode.ORG_MANAGER)
  @ApiOperation({ summary: 'Correct an existing energy consumption record (creates CorrectionLog)' })
  async correct(
    @Param('id') id: string,
    @Body() dto: CorrectEnergyRecordDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.energyRecordService.correct(id, dto, user.id, user.orgScopeIds);
  }

  @Post(':id/audit')
  @Roles(RoleCode.ADMIN, RoleCode.ORG_MANAGER)
  @ApiOperation({ summary: 'Audit/Confirm energy records (ADMIN/ORG_MANAGER only)' })
  async audit(
    @Param('id') id: string,
    @Body() dto: AuditEnergyRecordDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.energyRecordService.audit(id, dto, user.id, user.orgScopeIds);
  }

  @Delete(':id')
  @Roles(RoleCode.ADMIN, RoleCode.ENERGY_OFFICER, RoleCode.ORG_MANAGER)
  @ApiOperation({ summary: 'Void an energy record (audit trails will still be preserved)' })
  async remove(
    @Param('id') id: string,
    @Query('reason') reason: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.energyRecordService.voidRecord(id, reason || 'User requested deletion', user.id, user.orgScopeIds);
  }
}
