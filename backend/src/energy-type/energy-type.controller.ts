import { Body, Controller, Delete, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { EnergyTypeService } from './energy-type.service';
import { CreateEnergyTypeDto } from './dto/create-energy-type.dto';
import { UpdateEnergyTypeDto } from './dto/update-energy-type.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { RoleCode } from '@prisma/client';

@ApiTags('Energy Configuration')
@ApiBearerAuth('JWT')
@Controller('energy-types')
@UseGuards(RolesGuard)
export class EnergyTypeController {
  constructor(private readonly energyTypeService: EnergyTypeService) {}

  @Get()
  @ApiOperation({ summary: 'Get all energy types' })
  async findAll() {
    return this.energyTypeService.findAll();
  }

  @Post()
  @Roles(RoleCode.ADMIN)
  @ApiOperation({ summary: 'Create a new energy type (ADMIN only)' })
  async create(@Body() dto: CreateEnergyTypeDto) {
    return this.energyTypeService.create(dto);
  }

  @Put(':id')
  @Roles(RoleCode.ADMIN)
  @ApiOperation({ summary: 'Update an energy type (ADMIN only)' })
  async update(@Param('id') id: string, @Body() dto: UpdateEnergyTypeDto) {
    return this.energyTypeService.update(id, dto);
  }

  @Delete(':id')
  @Roles(RoleCode.ADMIN)
  @ApiOperation({ summary: 'Delete an energy type (ADMIN only)' })
  async remove(@Param('id') id: string) {
    return this.energyTypeService.remove(id);
  }
}
