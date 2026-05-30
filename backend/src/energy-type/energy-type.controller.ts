import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Post,
  Put,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CacheInterceptor, CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { EnergyTypeService } from './energy-type.service';
import { CreateEnergyTypeDto } from './dto/create-energy-type.dto';
import { UpdateEnergyTypeDto } from './dto/update-energy-type.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { RoleCode } from '@prisma/client';

const ENERGY_TYPES_CACHE_KEY = 'energy-types-list';

@ApiTags('Energy Configuration')
@ApiBearerAuth('JWT')
@Controller('energy-types')
@UseGuards(RolesGuard)
export class EnergyTypeController {
  constructor(
    private readonly energyTypeService: EnergyTypeService,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
  ) {}

  @Get()
  @UseInterceptors(CacheInterceptor)
  @ApiOperation({ summary: 'Get all energy types' })
  async findAll() {
    return this.energyTypeService.findAll();
  }

  private async invalidateCache() {
    await this.cacheManager.del(ENERGY_TYPES_CACHE_KEY);
  }

  @Post()
  @Roles(RoleCode.ADMIN)
  @ApiOperation({ summary: 'Create a new energy type (ADMIN only)' })
  async create(@Body() dto: CreateEnergyTypeDto) {
    const result = await this.energyTypeService.create(dto);
    await this.invalidateCache();
    return result;
  }

  @Put(':id')
  @Roles(RoleCode.ADMIN)
  @ApiOperation({ summary: 'Update an energy type (ADMIN only)' })
  async update(@Param('id') id: string, @Body() dto: UpdateEnergyTypeDto) {
    const result = await this.energyTypeService.update(id, dto);
    await this.invalidateCache();
    return result;
  }

  @Delete(':id')
  @Roles(RoleCode.ADMIN)
  @ApiOperation({ summary: 'Delete an energy type (ADMIN only)' })
  async remove(@Param('id') id: string) {
    const result = await this.energyTypeService.remove(id);
    await this.invalidateCache();
    return result;
  }
}
