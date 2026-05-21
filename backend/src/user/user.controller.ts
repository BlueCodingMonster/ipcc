import { Controller, Get, Post, Put, Delete, Body, Param } from '@nestjs/common';
import { UserService } from './user.service';
import { RoleCode } from '@prisma/client';

@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get()
  async getUsers() {
    return this.userService.getUsers();
  }

  @Post()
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
  async deleteUser(@Param('id') id: string) {
    return this.userService.deleteUser(id);
  }
}
