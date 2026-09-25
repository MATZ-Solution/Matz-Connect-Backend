import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { sessionStore } from '../core/api/session-store';

// Tests render the whole app (session check, router, on-demand pages), so allow for a slow start.
configure({ asyncUtilTimeout: 3000 });

// jsdom has no matchMedia; MUI uses it for the colour scheme and breakpoints.
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

// jsdom has no ResizeObserver; Recharts' ResponsiveContainer uses it to size charts.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
Object.defineProperty(window, 'ResizeObserver', { writable: true, value: ResizeObserverStub });

afterEach(() => {
  cleanup();
  sessionStore.clear();
});
