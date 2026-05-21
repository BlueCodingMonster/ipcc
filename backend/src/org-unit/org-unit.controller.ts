import { Body, Controller, Delete, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { OrgUnitService } from './org-unit.service';
import { CreateOrgUnitDto } from './dto/create-org-unit.dto';
import { UpdateOrgUnitDto } from './dto/update-org-unit.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { RoleCode } from '@prisma/client';

@ApiTags('Organization')
@ApiBearerAuth('JWT')
@Controller('org-units')
@UseGuards(RolesGuard)
export class OrgUnitController {
  constructor(private readonly orgUnitService: OrgUnitService) {}

  @Get()
  @ApiOperation({ summary: 'Get entire organization tree structure' })
  async getTree() {
    return this.orgUnitService.getTree();
  }

  @Post()
  @Roles(RoleCode.ADMIN, RoleCode.ORG_MANAGER)
  @ApiOperation({ summary: 'Create a new organization unit (ADMIN or ORG_MANAGER)' })
  async create(@Body() dto: CreateOrgUnitDto) {
    return this.orgUnitService.create(dto);
  }

  @Put(':id')
  @Roles(RoleCode.ADMIN, RoleCode.ORG_MANAGER)
  @ApiOperation({ summary: 'Update an organization unit (ADMIN or ORG_MANAGER)' })
  async update(@Param('id') id: string, @Body() dto: UpdateOrgUnitDto) {
    return this.orgUnitService.update(id, dto);
  }

  @Delete(':id')
  @Roles(RoleCode.ADMIN, RoleCode.ORG_MANAGER)
  @ApiOperation({ summary: 'Delete an organization unit (ADMIN or ORG_MANAGER)' })
  async remove(@Param('id') id: string) {
    return this.orgUnitService.remove(id);
  }
}
