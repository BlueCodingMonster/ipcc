import { Body, Controller, Delete, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { EquipmentService } from './equipment.service';
import { CreateEquipmentDto } from './dto/create-equipment.dto';
import { UpdateEquipmentDto } from './dto/update-equipment.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthUser } from '../auth/strategies/jwt.strategy';
import { RoleCode } from '@prisma/client';

@ApiTags('Equipment')
@ApiBearerAuth('JWT')
@Controller('equipment')
@UseGuards(RolesGuard)
export class EquipmentController {
  constructor(private readonly equipmentService: EquipmentService) {}

  @Get()
  @ApiOperation({ summary: '根据组织单元查询设备列表' })
  @ApiQuery({ name: 'orgUnitId', required: true, description: '组织单元 ID' })
  async findByOrgUnit(@Query('orgUnitId') orgUnitId: string, @CurrentUser() user?: AuthUser) {
    return this.equipmentService.findByOrgUnit(orgUnitId, user?.orgScopeIds);
  }

  @Post()
  @Roles(RoleCode.ADMIN, RoleCode.ORG_MANAGER)
  @ApiOperation({ summary: '新增设备（ADMIN 或 ORG_MANAGER）' })
  async create(@Body() dto: CreateEquipmentDto) {
    return this.equipmentService.create(dto);
  }

  @Put(':id')
  @Roles(RoleCode.ADMIN, RoleCode.ORG_MANAGER)
  @ApiOperation({ summary: '编辑设备（ADMIN 或 ORG_MANAGER）' })
  async update(@Param('id') id: string, @Body() dto: UpdateEquipmentDto) {
    return this.equipmentService.update(id, dto);
  }

  @Delete(':id')
  @Roles(RoleCode.ADMIN, RoleCode.ORG_MANAGER)
  @ApiOperation({ summary: '删除设备（ADMIN 或 ORG_MANAGER）' })
  async remove(@Param('id') id: string) {
    return this.equipmentService.remove(id);
  }
}
