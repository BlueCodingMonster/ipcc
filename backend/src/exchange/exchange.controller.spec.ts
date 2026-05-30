import { Test, TestingModule } from '@nestjs/testing';
import { ExchangeController } from './exchange.controller';
import { ExchangeService } from './exchange.service';

describe('ExchangeController', () => {
  let controller: ExchangeController;
  let mockService: any;
  let mockResponse: any;

  beforeEach(async () => {
    mockService = {
      generateTemplate: jest.fn().mockResolvedValue({ buffer: Buffer.from('mock'), filename: 'template.xlsx' }),
      importEnergyRecords: jest.fn().mockResolvedValue({ totalRows: 1, successCount: 1, skipCount: 0, overwriteCount: 0, errorCount: 0, errors: [], zeroValueCount: 0 }),
      exportEnergyRecords: jest.fn().mockResolvedValue({ buffer: Buffer.from('mock'), filename: 'export.xlsx' }),
    };

    mockResponse = {
      setHeader: jest.fn(),
      send: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ExchangeController],
      providers: [{ provide: ExchangeService, useValue: mockService }],
    }).compile();

    controller = module.get<ExchangeController>(ExchangeController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('downloadTemplate', () => {
    it('should set headers and send file', async () => {
      await controller.downloadTemplate(mockResponse, 'energy-monthly');
      expect(mockService.generateTemplate).toHaveBeenCalledWith('energy-monthly');
      expect(mockResponse.setHeader).toHaveBeenCalledWith('Content-Type', expect.any(String));
      expect(mockResponse.send).toHaveBeenCalled();
    });
  });

  describe('importEnergyRecords', () => {
    it('should delegate to exchangeService.importEnergyRecords', async () => {
      const mockFile = { buffer: Buffer.from('test') } as Express.Multer.File;
      await controller.importEnergyRecords(mockFile, 'SKIP', { id: 'user-1', orgScopeIds: [] } as any);
      expect(mockService.importEnergyRecords).toHaveBeenCalledWith(mockFile.buffer, 'SKIP', 'user-1', []);
    });
  });

  describe('exportEnergyRecords', () => {
    it('should set headers and send file', async () => {
      await controller.exportEnergyRecords(mockResponse, 'org-1', 'ELEC', 'MONTHLY' as any, '2026-05', { id: 'user-1', orgScopeIds: [] } as any);
      expect(mockService.exportEnergyRecords).toHaveBeenCalledWith({
        orgUnitId: 'org-1', energyTypeId: 'ELEC', periodType: 'MONTHLY', period: '2026-05', orgScopeIds: [],
      });
      expect(mockResponse.send).toHaveBeenCalled();
    });
  });
});
