import { Test, TestingModule } from '@nestjs/testing';
import { InstrumentSimulatorService } from './instrument-simulator.service';
import { InstrumentService } from './instrument.service';
import { PrismaService } from '../prisma/prisma.service';

describe('InstrumentSimulatorService', () => {
  let simulator: InstrumentSimulatorService;
  let mockPrisma: any;
  let mockInstrumentService: any;

  const mockMeasurePoints = [
    {
      id: 'mp-1',
      meterId: 'METER-ELEC-1',
      orgUnitId: 'org-1',
      energyTypeId: 'ELEC',
      isActive: true,
      energyType: { code: 'ELEC' },
    },
    {
      id: 'mp-2',
      meterId: 'METER-WATER-1',
      orgUnitId: 'org-1',
      energyTypeId: 'WATER',
      isActive: true,
      energyType: { code: 'WATER' },
    },
  ];

  beforeEach(async () => {
    mockPrisma = {
      measurePoint: {
        findMany: jest.fn().mockResolvedValue(mockMeasurePoints),
      },
      user: {
        findFirst: jest.fn().mockResolvedValue({ id: 'admin-id', username: 'admin' }),
      },
      collectSource: {
        findFirst: jest.fn().mockResolvedValue({ id: 'source-1', name: '模拟采集系统' }),
        create: jest.fn().mockResolvedValue({ id: 'source-1', name: '模拟采集系统' }),
      },
      collectCredential: {
        count: jest.fn().mockResolvedValue(1),
        create: jest.fn().mockResolvedValue({ id: 'cred-1' }),
      },
      collectSourceMap: {
        upsert: jest.fn().mockResolvedValue({ id: 'map-1' }),
      },
    };

    mockInstrumentService = {
      submitReading: jest.fn().mockResolvedValue({ id: 'record-1' }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InstrumentSimulatorService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: InstrumentService, useValue: mockInstrumentService },
      ],
    }).compile();

    simulator = module.get<InstrumentSimulatorService>(InstrumentSimulatorService);
  });

  it('should be defined', () => {
    expect(simulator).toBeDefined();
  });

  describe('onModuleInit', () => {
    it('should skip starting timer in test environment', () => {
      // process.env.NODE_ENV is 'test' by default in Jest
      const originalEnv = process.env.NODE_ENV;
      try {
        process.env.NODE_ENV = 'test';
        const spy = jest.spyOn(global, 'setInterval');
        simulator.onModuleInit();
        expect(spy).not.toHaveBeenCalled();
      } finally {
        process.env.NODE_ENV = originalEnv;
      }
    });
  });

  describe('runSimulation', () => {
    it('should generate simulated data and invoke submitReading', async () => {
      await simulator.runSimulation();

      expect(mockPrisma.measurePoint.findMany).toHaveBeenCalledWith({
        where: { meterId: { not: null }, isActive: true },
        include: { energyType: true },
      });

      expect(mockPrisma.user.findFirst).toHaveBeenCalledWith({
        where: { username: 'admin' },
      });

      expect(mockInstrumentService.submitReading).toHaveBeenCalledTimes(2);

      // Verify the generated payload parameters
      const firstCall = mockInstrumentService.submitReading.mock.calls[0][0];
      expect(firstCall.meterId).toBe('METER-ELEC-1');
      expect(firstCall.rawValue).toBeGreaterThan(0);
      expect(firstCall.timestamp).toBeDefined();
      expect(firstCall.remarks).toContain('模拟源自动定时上报数据');

      const secondCall = mockInstrumentService.submitReading.mock.calls[1][0];
      expect(secondCall.meterId).toBe('METER-WATER-1');
      expect(secondCall.rawValue).toBeGreaterThan(0);
    });

    it('should do nothing if no active measure points have meterId', async () => {
      mockPrisma.measurePoint.findMany.mockResolvedValue([]);

      await simulator.runSimulation();

      expect(mockInstrumentService.submitReading).not.toHaveBeenCalled();
    });
  });

  describe('onModuleDestroy', () => {
    it('should clean up the timer if set', () => {
      const clearIntervalSpy = jest.spyOn(global, 'clearInterval');
      // Set private timer for testing cleanup
      (simulator as any).timer = setInterval(() => {}, 1000);
      
      simulator.onModuleDestroy();
      
      expect(clearIntervalSpy).toHaveBeenCalled();
      expect((simulator as any).timer).toBeNull();
    });
  });
});
