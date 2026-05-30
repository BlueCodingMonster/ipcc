import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { wrapWithProviders } from '../helpers';

const { getMock, postMock } = vi.hoisted(() => ({
  getMock: vi.fn(),
  postMock: vi.fn(),
}));

vi.mock('../../utils/request', () => ({
  default: {
    get: getMock,
    post: postMock,
    interceptors: { response: { use: vi.fn() } },
  },
}));

vi.mock('echarts-for-react', () => ({
  default: () => <div data-testid="echart-mock" />,
}));

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

describe('EnergyEntry', () => {
  it('should load and render the energy entry page', async () => {
    getMock.mockResolvedValue({ data: [] });

    const { default: EnergyEntry } = await import('../../pages/Energy/Entry');
    const { container } = render(wrapWithProviders(<EnergyEntry />, '/energy/entry'));

    expect(container).toBeInTheDocument();
    expect(container.querySelector('.ant-card')).toBeInTheDocument();
  });
});
