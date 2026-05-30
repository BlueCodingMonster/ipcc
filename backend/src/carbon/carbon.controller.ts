import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CarbonService } from './carbon.service';
import { CreateCarbonFactorDto } from './dto/create-carbon-factor.dto';
import { UpdateCarbonFactorDto } from './dto/update-carbon-factor.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthUser } from '../auth/strategies/jwt.strategy';
import { RoleCode } from '@prisma/client';

@ApiTags('Carbon')
@ApiBearerAuth('JWT')
@Controller('carbon')
@UseGuards(RolesGuard)
export class CarbonController {
  constructor(private readonly carbonService: CarbonService) {}

  @Get('factors')
  @Roles(RoleCode.ADMIN, RoleCode.ORG_MANAGER, RoleCode.ENERGY_OFFICER, RoleCode.GROUP_MANAGER, RoleCode.VIEWER)
  @ApiOperation({ summary: '获取所有排放因子列表' })
  async findAllFactors() {
    return this.carbonService.findAllFactors();
  }

  @Post('factors')
  @Roles(RoleCode.ADMIN, RoleCode.ORG_MANAGER)
  @ApiOperation({ summary: '新增排放因子（ADMIN 或 ORG_MANAGER）' })
  async createFactor(@Body() dto: CreateCarbonFactorDto) {
    return this.carbonService.createFactor(dto);
  }

  @Put('factors/:id')
  @Roles(RoleCode.ADMIN, RoleCode.ORG_MANAGER)
  @ApiOperation({ summary: '编辑排放因子（ADMIN 或 ORG_MANAGER）' })
  async updateFactor(@Param('id') id: string, @Body() dto: UpdateCarbonFactorDto) {
    return this.carbonService.updateFactor(id, dto);
  }

  @Delete('factors/:id')
  @Roles(RoleCode.ADMIN, RoleCode.ORG_MANAGER)
  @ApiOperation({ summary: '删除排放因子（ADMIN 或 ORG_MANAGER）' })
  async removeFactor(@Param('id') id: string) {
    return this.carbonService.removeFactor(id);
  }

  @Get('calculate')
  @Roles(RoleCode.ADMIN, RoleCode.GROUP_MANAGER, RoleCode.ORG_MANAGER, RoleCode.ENERGY_OFFICER, RoleCode.VIEWER)
  @ApiOperation({ summary: '计算碳排放量（CO₂）' })
  @ApiQuery({ name: 'orgUnitId', required: true })
  @ApiQuery({ name: 'periodType', required: true, example: 'MONTHLY' })
  @ApiQuery({ name: 'period', required: true, example: '2025-06' })
  @ApiQuery({ name: 'includeChildren', required: false, example: 'true' })
  async calculate(
    @Query('orgUnitId') orgUnitId: string,
    @Query('periodType') periodType: string,
    @Query('period') period: string,
    @Query('includeChildren') includeChildren?: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.carbonService.calculate(
      orgUnitId,
      periodType,
      period,
      includeChildren !== 'false',
      user?.orgScopeIds,
    );
  }
}
