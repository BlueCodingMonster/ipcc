import { Body, Controller, Delete, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ProductionValueService } from './production-value.service';
import { CreateProductionValueDto } from './dto/create-production-value.dto';
import { UpdateProductionValueDto } from './dto/update-production-value.dto';
import { AuditProductionValueDto } from './dto/audit-production-value.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthUser } from '../auth/strategies/jwt.strategy';
import { PeriodType, RecordStatus, RoleCode } from '@prisma/client';

@ApiTags('ProductionValue')
@ApiBearerAuth('JWT')
@Controller('production-values')
@UseGuards(RolesGuard)
export class ProductionValueController {
  constructor(private readonly productionValueService: ProductionValueService) {}

  @Get()
  @ApiOperation({ summary: 'Get production values' })
  async findAll(
    @Query('orgUnitId') orgUnitId?: string,
    @Query('periodType') periodType?: PeriodType,
    @Query('period') period?: string,
    @Query('status') status?: RecordStatus,
    @Query('includeChildren') includeChildren?: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.productionValueService.findAll({
      orgUnitId,
      periodType,
      period,
      status,
      includeChildren,
      orgScopeIds: user?.orgScopeIds,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get production value details' })
  async findOne(@Param('id') id: string) {
    return this.productionValueService.findOne(id);
  }

  @Post()
  @Roles(RoleCode.ADMIN, RoleCode.ENERGY_OFFICER, RoleCode.ORG_MANAGER)
  @ApiOperation({ summary: 'Create a production value record (ADMIN/ORG_MANAGER/ENERGY_OFFICER only)' })
  async create(@Body() dto: CreateProductionValueDto, @CurrentUser() user: AuthUser) {
    return this.productionValueService.create(dto, user.id, user.orgScopeIds);
  }

  @Put(':id')
  @Roles(RoleCode.ADMIN, RoleCode.ENERGY_OFFICER, RoleCode.ORG_MANAGER)
  @ApiOperation({ summary: 'Update a production value record (ADMIN/ORG_MANAGER/ENERGY_OFFICER only)' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateProductionValueDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.productionValueService.update(id, dto, user.orgScopeIds);
  }

  @Post(':id/audit')
  @Roles(RoleCode.ADMIN, RoleCode.ORG_MANAGER)
  @ApiOperation({ summary: 'Audit a production value record (ADMIN/ORG_MANAGER only)' })
  async audit(
    @Param('id') id: string,
    @Body() dto: AuditProductionValueDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.productionValueService.audit(id, dto, user.orgScopeIds);
  }

  @Delete(':id')
  @Roles(RoleCode.ADMIN, RoleCode.ENERGY_OFFICER, RoleCode.ORG_MANAGER)
  @ApiOperation({ summary: 'Delete a production value record (ADMIN/ORG_MANAGER/ENERGY_OFFICER only)' })
  async remove(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.productionValueService.remove(id, user.orgScopeIds);
  }
}
