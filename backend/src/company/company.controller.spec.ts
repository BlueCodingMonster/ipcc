import { Test, TestingModule } from '@nestjs/testing';
import { CompanyController } from './company.controller';
import { CompanyService } from './company.service';

describe('CompanyController', () => {
  let controller: CompanyController;
  let mockService: any;

  beforeEach(async () => {
    mockService = {
      getFirst: jest.fn().mockResolvedValue({ id: 'company-1', name: 'Test Corp' }),
      update: jest.fn().mockResolvedValue({ id: 'company-1', name: 'Updated' }),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [CompanyController],
      providers: [{ provide: CompanyService, useValue: mockService }],
    }).compile();

    controller = module.get<CompanyController>(CompanyController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getCompany', () => {
    it('should delegate to companyService.getFirst', async () => {
      const result = await controller.getCompany();
      expect(mockService.getFirst).toHaveBeenCalled();
      expect(result.name).toBe('Test Corp');
    });
  });

  describe('updateCompany', () => {
    it('should delegate to companyService.update', async () => {
      const dto = { name: 'Updated Corp' } as any;
      await controller.updateCompany('company-1', dto);
      expect(mockService.update).toHaveBeenCalledWith('company-1', dto);
    });
  });
});
