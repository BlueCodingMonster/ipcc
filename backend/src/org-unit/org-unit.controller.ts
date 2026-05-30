import { Body, Controller, Delete, Get, Inject, Param, Post, Put, UseGuards, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CacheInterceptor, CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { OrgUnitService } from './org-unit.service';
import { CreateOrgUnitDto } from './dto/create-org-unit.dto';
import { UpdateOrgUnitDto } from './dto/update-org-unit.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { RoleCode } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthUser } from '../auth/strategies/jwt.strategy';

const ORG_TREE_CACHE_KEY = 'org-units-tree';

@ApiTags('Organization')
@ApiBearerAuth('JWT')
@Controller('org-units')
@UseGuards(RolesGuard)
export class OrgUnitController {
  constructor(
    private readonly orgUnitService: OrgUnitService,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Get organization tree structure' })
  async getTree(@CurrentUser() user?: AuthUser) {
    return this.orgUnitService.getTree(user?.orgScopeIds);
  }

  private async invalidateTreeCache() {
    await this.cacheManager.del(ORG_TREE_CACHE_KEY);
  }

  @Post()
  @Roles(RoleCode.ADMIN, RoleCode.ORG_MANAGER)
  @ApiOperation({ summary: 'Create a new organization unit (ADMIN or ORG_MANAGER)' })
  async create(@Body() dto: CreateOrgUnitDto) {
    const result = await this.orgUnitService.create(dto);
    await this.invalidateTreeCache();
    return result;
  }

  @Put(':id')
  @Roles(RoleCode.ADMIN, RoleCode.ORG_MANAGER)
  @ApiOperation({ summary: 'Update an organization unit (ADMIN or ORG_MANAGER)' })
  async update(@Param('id') id: string, @Body() dto: UpdateOrgUnitDto) {
    const result = await this.orgUnitService.update(id, dto);
    await this.invalidateTreeCache();
    return result;
  }

  @Delete(':id')
  @Roles(RoleCode.ADMIN, RoleCode.ORG_MANAGER)
  @ApiOperation({ summary: 'Delete an organization unit (ADMIN or ORG_MANAGER)' })
  async remove(@Param('id') id: string) {
    const result = await this.orgUnitService.remove(id);
    await this.invalidateTreeCache();
    return result;
  }
}
