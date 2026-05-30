import { Controller, Get, Post, Put, Delete, Body, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserService } from './user.service';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { RoleCode } from '@prisma/client';

@ApiTags('User')
@ApiBearerAuth('JWT')
@Controller('users')
@UseGuards(RolesGuard)
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get()
  @Roles(RoleCode.ADMIN)
  @ApiOperation({ summary: '获取全部用户列表（仅 ADMIN）' })
  async getUsers() {
    return this.userService.getUsers();
  }

  @Post()
  @Roles(RoleCode.ADMIN)
  @ApiOperation({ summary: '新建用户（仅 ADMIN）' })
  async createUser(@Body() body: any) {
    return this.userService.createUser({
      username: body.username,
      realName: body.realName,
      email: body.email,
      phone: body.phone,
      roles: body.roles,
    });
  }

  @Put(':id')
  @Roles(RoleCode.ADMIN)
  @ApiOperation({ summary: '更新用户信息（仅 ADMIN）' })
  async updateUser(@Param('id') id: string, @Body() body: any) {
    return this.userService.updateUser(id, {
      realName: body.realName,
      email: body.email,
      phone: body.phone,
      isActive: body.isActive,
      roles: body.roles,
    });
  }

  @Delete(':id')
  @Roles(RoleCode.ADMIN)
  @ApiOperation({ summary: '删除用户（仅 ADMIN）' })
  async deleteUser(@Param('id') id: string) {
    return this.userService.deleteUser(id);
  }
}
