import { CallHandler, ExecutionContext } from '@nestjs/common';
import { lastValueFrom, of, throwError } from 'rxjs';
import { AuditInterceptor } from './audit.interceptor';

describe('AuditInterceptor', () => {
  let auditService: { log: jest.Mock };
  let interceptor: AuditInterceptor;

  const createContext = (request: Record<string, any>): ExecutionContext =>
    ({
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    }) as ExecutionContext;

  const createHandler = (response: any): CallHandler => ({
    handle: () => of(response),
  });

  beforeEach(() => {
    auditService = {
      log: jest.fn().mockResolvedValue(undefined),
    };
    interceptor = new AuditInterceptor(auditService as any);
  });

  it('writes an audit log for successful authenticated POST requests and reads resource id from wrapped response data', async () => {
    const context = createContext({
      method: 'POST',
      url: '/api/energy-types',
      params: {},
      body: { name: 'Electricity', password: 'secret' },
      user: { id: 'user-1', username: 'admin' },
      ip: '127.0.0.1',
      headers: {},
    });

    const result = await lastValueFrom(
      interceptor.intercept(
        context,
        createHandler({
          code: 0,
          message: 'success',
          data: { id: 'energy-type-1' },
        }),
      ),
    );

    expect(result).toEqual({
      code: 0,
      message: 'success',
      data: { id: 'energy-type-1' },
    });
    expect(auditService.log).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-1',
        username: 'admin',
        action: 'CREATE',
        resource: 'EnergyType',
        resourceId: 'energy-type-1',
        details: expect.objectContaining({
          method: 'POST',
          path: '/energy-types',
          body: { name: 'Electricity', password: '***' },
        }),
        ipAddress: '127.0.0.1',
      }),
    );
  });

  it('skips read-only, unauthenticated, login, and instrument reading requests', async () => {
    const cases = [
      {
        method: 'GET',
        url: '/api/energy-types',
        user: { id: 'user-1', username: 'admin' },
      },
      { method: 'POST', url: '/api/energy-types' },
      {
        method: 'POST',
        url: '/api/auth/login',
        user: { id: 'user-1', username: 'admin' },
      },
      {
        method: 'POST',
        url: '/api/instrument/reading',
        user: { id: 'user-1', username: 'admin' },
      },
    ];

    for (const request of cases) {
      await lastValueFrom(
        interceptor.intercept(
          createContext({ params: {}, body: {}, headers: {}, ...request }),
          createHandler({ id: 'ignored' }),
        ),
      );
    }

    expect(auditService.log).not.toHaveBeenCalled();
  });

  it('does not write an audit log when the business request fails', async () => {
    await expect(
      lastValueFrom(
        interceptor.intercept(
          createContext({
            method: 'DELETE',
            url: '/api/users/user-2',
            params: { id: 'user-2' },
            body: {},
            user: { id: 'user-1', username: 'admin' },
            headers: {},
          }),
          { handle: () => throwError(() => new Error('delete failed')) },
        ),
      ),
    ).rejects.toThrow('delete failed');

    expect(auditService.log).not.toHaveBeenCalled();
  });
});
