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

describe('AlertRules', () => {
  it('should load and render the alert rules page', async () => {
    getMock.mockImplementation((url: string) => {
      if (url.includes('alert-rules')) return Promise.resolve({ data: [] });
      if (url.includes('alert-records')) return Promise.resolve({ data: [] });
      if (url.includes('org-units')) return Promise.resolve({ data: [] });
      if (url.includes('energy-types')) return Promise.resolve({ data: [] });
      return Promise.resolve({ data: [] });
    });

    const { default: AlertRules } = await import('../../pages/Alert/Rules');
    const { container } = render(wrapWithProviders(<AlertRules />, '/alert/rules'));

    expect(container).toBeInTheDocument();
    expect(container.querySelector('.ant-card')).toBeInTheDocument();
  });
});
