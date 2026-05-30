import { Body, Controller, Delete, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { MeasurePointService } from './measure-point.service';
import { CreateMeasurePointDto } from './dto/create-measure-point.dto';
import { UpdateMeasurePointDto } from './dto/update-measure-point.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthUser } from '../auth/strategies/jwt.strategy';
import { RoleCode } from '@prisma/client';

@ApiTags('MeasurePoint')
@ApiBearerAuth('JWT')
@Controller('measure-points')
@UseGuards(RolesGuard)
export class MeasurePointController {
  constructor(private readonly measurePointService: MeasurePointService) {}

  @Get()
  @ApiOperation({ summary: 'Get all measure points' })
  async findAll(
    @Query('orgUnitId') orgUnitId?: string,
    @Query('energyTypeId') energyTypeId?: string,
    @Query('isActive') isActive?: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.measurePointService.findAll({ orgUnitId, energyTypeId, isActive, orgScopeIds: user?.orgScopeIds });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get measure point details' })
  async findOne(@Param('id') id: string) {
    return this.measurePointService.findOne(id);
  }

  @Post()
  @Roles(RoleCode.ADMIN, RoleCode.ORG_MANAGER)
  @ApiOperation({ summary: 'Create a new measure point (ADMIN/ORG_MANAGER only)' })
  async create(@Body() dto: CreateMeasurePointDto) {
    return this.measurePointService.create(dto);
  }

  @Put(':id')
  @Roles(RoleCode.ADMIN, RoleCode.ORG_MANAGER)
  @ApiOperation({ summary: 'Update a measure point (ADMIN/ORG_MANAGER only)' })
  async update(@Param('id') id: string, @Body() dto: UpdateMeasurePointDto) {
    return this.measurePointService.update(id, dto);
  }

  @Delete(':id')
  @Roles(RoleCode.ADMIN)
  @ApiOperation({ summary: 'Delete a measure point (ADMIN only)' })
  async remove(@Param('id') id: string) {
    return this.measurePointService.remove(id);
  }
}
