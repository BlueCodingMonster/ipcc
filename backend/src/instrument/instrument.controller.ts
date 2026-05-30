import { Body, Controller, Get, Post, Put, Param, Query, Req, UseGuards, Ip } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { InstrumentService } from './instrument.service';
import { SubmitReadingDto } from './dto/submit-reading.dto';
import { CreateCollectSourceDto } from './dto/create-collect-source.dto';
import { CreateSourceMapDto } from './dto/create-source-map.dto';
import { CreateCredentialDto } from './dto/create-credential.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { CollectTokenGuard } from './guards/collect-token.guard';
import { AuthUser } from '../auth/strategies/jwt.strategy';
import { RoleCode } from '@prisma/client';

@ApiTags('Instrument')
@ApiBearerAuth('JWT')
@Controller('instrument')
@UseGuards(RolesGuard)
export class InstrumentController {
  constructor(private readonly instrumentService: InstrumentService) {}

  @Post('reading')
  @Public()
  @UseGuards(CollectTokenGuard)
  @ApiOperation({ summary: '提交仪表读数（机机凭证或常规用户验证）' })
  async submitReading(@Body() dto: SubmitReadingDto, @Req() req: any, @Ip() ip: string) {
    return this.instrumentService.submitReading(dto, req.user.userId, ip, req.collectSource?.id);
  }

  // ============================================================
  // 接入源治理管理接口（限 ADMIN）
  // ============================================================

  @Post('source')
  @Roles(RoleCode.ADMIN)
  @ApiOperation({ summary: '创建采集源台账' })
  async createSource(@Body() dto: CreateCollectSourceDto) {
    return this.instrumentService.createSource(dto);
  }

  @Get('source')
  @Roles(RoleCode.ADMIN, RoleCode.ORG_MANAGER)
  @ApiOperation({ summary: '列出所有采集源' })
  async listSources() {
    return this.instrumentService.listSources();
  }

  @Put('source/:id/status')
  @Roles(RoleCode.ADMIN)
  @ApiOperation({ summary: '启停控制采集源' })
  async toggleSourceStatus(@Param('id') id: string, @Body('isActive') isActive: boolean) {
    return this.instrumentService.toggleSourceStatus(id, isActive);
  }

  @Post('source/:id/credential')
  @Roles(RoleCode.ADMIN)
  @ApiOperation({ summary: '创建并生成 API Token 凭证（仅首次显示明文）' })
  async createCredential(@Param('id') id: string, @Body() dto: CreateCredentialDto) {
    return this.instrumentService.createCredential(id, dto);
  }

  @Post('source/:id/map')
  @Roles(RoleCode.ADMIN)
  @ApiOperation({ summary: '建立物理计量点映射' })
  async createSourceMap(@Param('id') id: string, @Body() dto: CreateSourceMapDto) {
    return this.instrumentService.createSourceMap(id, dto);
  }

  @Put('source/map/:mapId/status')
  @Roles(RoleCode.ADMIN)
  @ApiOperation({ summary: '启停控制单个仪表映射' })
  async toggleMapStatus(@Param('mapId') mapId: string, @Body('isActive') isActive: boolean) {
    return this.instrumentService.toggleMapStatus(mapId, isActive);
  }

  // ============================================================
  // 看板/监控接口
  // ============================================================

  @Get('status')
  @ApiOperation({ summary: '获取仪表采集质量状态监控' })
  @ApiQuery({ name: 'orgUnitId', required: false, description: '组织单元 ID' })
  async getStatus(@Query('orgUnitId') orgUnitId?: string, @CurrentUser() user?: AuthUser) {
    return this.instrumentService.getStatus(orgUnitId, user?.orgScopeIds);
  }

  @Get('readings')
  @ApiOperation({ summary: '查询仪表采集历史记录' })
  @ApiQuery({ name: 'meterId', required: false, description: '仪表编号' })
  @ApiQuery({ name: 'measurePointId', required: false, description: '计量点 ID' })
  @ApiQuery({ name: 'startDate', required: false, description: '起始日期 (YYYY-MM)' })
  @ApiQuery({ name: 'endDate', required: false, description: '结束日期 (YYYY-MM)' })
  @ApiQuery({ name: 'limit', required: false, description: '返回条数限制，默认100' })
  async getReadings(
    @Query('meterId') meterId?: string,
    @Query('measurePointId') measurePointId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('limit') limit?: number,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.instrumentService.getReadings({ meterId, measurePointId, startDate, endDate, limit: limit ? Number(limit) : undefined, orgScopeIds: user?.orgScopeIds });
  }

  @Get('logs')
  @Roles(RoleCode.ADMIN)
  @ApiOperation({ summary: '查询采集接收排错时序日志' })
  @ApiQuery({ name: 'meterId', required: false, description: '外部仪表编号' })
  @ApiQuery({ name: 'status', required: false, description: '处理结果状态' })
  @ApiQuery({ name: 'page', required: false, description: '页码，默认 1' })
  @ApiQuery({ name: 'limit', required: false, description: '每页条数，默认 10' })
  async getInboundLogs(
    @Query('meterId') meterId?: string,
    @Query('status') status?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.instrumentService.getInboundLogs({ meterId, status, page, limit });
  }
}
