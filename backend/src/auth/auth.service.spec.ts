import { Test, TestingModule } from '@nestjs/testing';
import { AuthService, JwtPayload } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';

jest.mock('bcrypt', () => ({
  compare: jest.fn(),
}));

describe('AuthService', () => {
  let service: AuthService;
  let mockPrisma: any;
  let mockJwt: any;
  let mockConfig: any;
  let mockAuditService: any;

  const mockUser = {
    id: 'user-1',
    username: 'admin',
    passwordHash: 'hashed-pw',
    realName: 'Admin',
    email: 'admin@test.com',
    phone: '13800000000',
    isActive: true,
    lastLoginAt: null,
    roles: [{ roleCode: 'ADMIN', orgScope: null }],
  };

  beforeEach(async () => {
    mockPrisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue(mockUser),
        update: jest.fn().mockResolvedValue(mockUser),
      },
    };

    mockJwt = {
      sign: jest.fn().mockReturnValue('mock-token'),
    };

    mockConfig = {
      get: jest.fn().mockReturnValue('7d'),
    };

    mockAuditService = {
      log: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: JwtService, useValue: mockJwt },
        { provide: ConfigService, useValue: mockConfig },
        { provide: AuditService, useValue: mockAuditService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('login', () => {
    it('should return token and user info on valid credentials', async () => {
      (bcrypt.compare as jest.Mock).mockResolvedValueOnce(true);

      const result = await service.login({ username: 'admin', password: 'Admin@2026!' });

      expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({
        where: { username: 'admin' },
        include: { roles: true },
      });
      expect(bcrypt.compare).toHaveBeenCalledWith('Admin@2026!', 'hashed-pw');
      expect(result.token).toBe('mock-token');
      expect(result.user.id).toBe('user-1');
      expect(result.user.roles).toEqual(['ADMIN']);
    });

    it('should throw UnauthorizedException for non-existent user', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce(null);
      await expect(service.login({ username: 'ghost', password: 'x' })).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException for inactive user', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce({ ...mockUser, isActive: false });
      await expect(service.login({ username: 'admin', password: 'x' })).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException for wrong password', async () => {
      (bcrypt.compare as jest.Mock).mockResolvedValueOnce(false);
      await expect(service.login({ username: 'admin', password: 'wrong' })).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('getProfile', () => {
    it('should return user profile with roles and org scopes', async () => {
      const mockProfile = {
        ...mockUser,
        roles: [{ roleCode: 'ADMIN', orgScope: null }],
      };
      mockPrisma.user.findUnique.mockResolvedValueOnce(mockProfile);

      const result = await service.getProfile('user-1');
      expect(result.id).toBe('user-1');
      expect(result.roles).toBeDefined();
    });

    it('should throw UnauthorizedException when user not found', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce(null);
      await expect(service.getProfile('bad-id')).rejects.toThrow(UnauthorizedException);
    });
  });
});
