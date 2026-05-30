import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { wrapWithProviders } from '../helpers';

const { getMock } = vi.hoisted(() => ({ getMock: vi.fn() }));

vi.mock('../../utils/request', () => ({
  default: {
    get: getMock,
    post: vi.fn().mockResolvedValue({}),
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

describe('Dashboard', () => {
  it('should load and render the dashboard module', async () => {
    getMock.mockResolvedValue({ data: { totalEnergy: 0, totalProductionValue: 0, alertCount: 0, orgCount: 0 } });

    const { default: Dashboard } = await import('../../pages/Dashboard');
    const { container } = render(wrapWithProviders(<Dashboard />));

    expect(container).toBeInTheDocument();
    expect(container.querySelector('.ant-card')).toBeInTheDocument();
  });
});
