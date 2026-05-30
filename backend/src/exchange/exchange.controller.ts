import {
  Controller,
  Get,
  Post,
  Query,
  Param,
  UploadedFile,
  UseInterceptors,
  UseGuards,
  Res,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { ExchangeService } from './exchange.service';
import { SkipResponseWrapper } from '../common/decorators/skip-response-wrapper.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthUser } from '../auth/strategies/jwt.strategy';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { RoleCode, PeriodType } from '@prisma/client';

@ApiTags('Exchange')
@ApiBearerAuth('JWT')
@Controller('exchange')
@UseGuards(RolesGuard)
export class ExchangeController {
  constructor(private readonly exchangeService: ExchangeService) {}

  @Get('template/:type')
  @SkipResponseWrapper()
  @ApiOperation({ summary: 'Download import template (energy-monthly | energy-daily)' })
  async downloadTemplate(@Res() res: Response, @Param('type') type: string) {
    const { buffer, filename } = await this.exchangeService.generateTemplate(type);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(filename)}"`);
    res.send(buffer);
  }

  @Post('import/energy-records')
  @Roles(RoleCode.ADMIN, RoleCode.ENERGY_OFFICER, RoleCode.ORG_MANAGER)
  @ApiOperation({ summary: 'Import energy records from Excel file' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  async importEnergyRecords(
    @UploadedFile() file: Express.Multer.File,
    @Query('conflictStrategy') conflictStrategy: 'OVERWRITE' | 'SKIP' = 'SKIP',
    @CurrentUser() user: AuthUser,
  ) {
    if (!file) {
      throw new Error('未上传文件');
    }
    return this.exchangeService.importEnergyRecords(file.buffer, conflictStrategy, user.id, user.orgScopeIds);
  }

  @Get('export/energy-records')
  @SkipResponseWrapper()
  @Roles(RoleCode.ADMIN, RoleCode.ORG_MANAGER, RoleCode.GROUP_MANAGER, RoleCode.VIEWER)
  @ApiOperation({ summary: 'Export energy records to Excel' })
  async exportEnergyRecords(
    @Res() res: Response,
    @Query('orgUnitId') orgUnitId?: string,
    @Query('energyTypeId') energyTypeId?: string,
    @Query('periodType') periodType?: PeriodType,
    @Query('period') period?: string,
    @CurrentUser() user?: AuthUser,
  ) {
    const { buffer, filename } = await this.exchangeService.exportEnergyRecords({
      orgUnitId,
      energyTypeId,
      periodType,
      period,
      orgScopeIds: user?.orgScopeIds,
    });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(filename)}"`);
    res.send(buffer);
  }
}
