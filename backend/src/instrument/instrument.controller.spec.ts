import { Test, TestingModule } from '@nestjs/testing';
import { InstrumentController } from './instrument.controller';
import { InstrumentService } from './instrument.service';
import { PrismaService } from '../prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';

describe('InstrumentController', () => {
  let controller: InstrumentController;
  let mockService: any;

  beforeEach(async () => {
    mockService = {
      submitReading: jest.fn().mockResolvedValue({ id: 'er-1' }),
      getStatus: jest.fn().mockResolvedValue([{ measurePointId: 'mp-1', isOnline: true }]),
      getReadings: jest.fn().mockResolvedValue([{ id: 'er-1', value: 100 }]),
      getInboundLogs: jest.fn().mockResolvedValue({ data: [], total: 0 }),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [InstrumentController],
      providers: [
        { provide: InstrumentService, useValue: mockService },
        { provide: PrismaService, useValue: {} },
        { provide: JwtService, useValue: {} },
      ],
    }).compile();

    controller = module.get<InstrumentController>(InstrumentController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('submitReading', () => {
    it('should delegate to instrumentService.submitReading', async () => {
      const dto = { meterId: 'M001', rawValue: 100, timestamp: '2026-05-01' };
      const req = { user: { userId: 'user-1' } };
      await controller.submitReading(dto as any, req, '127.0.0.1');
      expect(mockService.submitReading).toHaveBeenCalledWith(dto, 'user-1', '127.0.0.1', undefined);
    });
  });

  describe('getStatus', () => {
    it('should return collection status', async () => {
      const result = await controller.getStatus('org-1');
      expect(result[0].isOnline).toBe(true);
      expect(mockService.getStatus).toHaveBeenCalledWith('org-1', undefined);
    });
  });

  describe('getReadings', () => {
    it('should delegate to instrumentService.getReadings', async () => {
      await controller.getReadings('M001', 'mp-1', undefined, undefined, 10);
      expect(mockService.getReadings).toHaveBeenCalledWith({
        meterId: 'M001', measurePointId: 'mp-1', startDate: undefined, endDate: undefined, limit: 10, orgScopeIds: undefined,
      });
    });
  });

  describe('getInboundLogs', () => {
    it('should delegate to instrumentService.getInboundLogs', async () => {
      await controller.getInboundLogs('M001', 'SUCCESS', 1, 10);
      expect(mockService.getInboundLogs).toHaveBeenCalledWith({
        meterId: 'M001', status: 'SUCCESS', page: 1, limit: 10,
      });
    });
  });
});
