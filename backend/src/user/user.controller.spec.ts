import { Test, TestingModule } from '@nestjs/testing';
import { UserController } from './user.controller';
import { UserService } from './user.service';

describe('UserController', () => {
  let controller: UserController;
  let mockService: any;

  beforeEach(async () => {
    mockService = {
      getUsers: jest.fn().mockResolvedValue([{ id: 'user-1', username: 'admin' }]),
      createUser: jest.fn().mockResolvedValue({ id: 'user-new' }),
      updateUser: jest.fn().mockResolvedValue({ id: 'user-1' }),
      deleteUser: jest.fn().mockResolvedValue({ success: true }),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [UserController],
      providers: [{ provide: UserService, useValue: mockService }],
    }).compile();

    controller = module.get<UserController>(UserController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getUsers', () => {
    it('should delegate to userService.getUsers', async () => {
      const result = await controller.getUsers();
      expect(mockService.getUsers).toHaveBeenCalled();
      expect(result).toEqual([{ id: 'user-1', username: 'admin' }]);
    });
  });

  describe('createUser', () => {
    it('should delegate to userService.createUser', async () => {
      const body = { username: 'new-user', realName: 'New User', email: 'a@b.com', phone: '123', roles: ['VIEWER'] };
      await controller.createUser(body);
      expect(mockService.createUser).toHaveBeenCalledWith({
        username: 'new-user', realName: 'New User', email: 'a@b.com', phone: '123', roles: ['VIEWER'],
      });
    });
  });

  describe('deleteUser', () => {
    it('should delegate to userService.deleteUser', async () => {
      await controller.deleteUser('user-1');
      expect(mockService.deleteUser).toHaveBeenCalledWith('user-1');
    });
  });
});
