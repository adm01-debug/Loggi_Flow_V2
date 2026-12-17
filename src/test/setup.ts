import '@testing-library/jest-dom';
import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';

if (typeof window !== "undefined") {
  const stack: Array<{ el: HTMLElement; last: { current: HTMLElement | null } }> = [];
  (window as any).__sync = {
    register(el: HTMLElement, last: { current: HTMLElement | null }) { stack.push({ el, last }); },
    unregister(el: HTMLElement) { const i = stack.findIndex((s) => s.el === el); if (i >= 0) stack.splice(i, 1); },
    onFocusIn(event: FocusEvent, container: HTMLElement | null, last: { current: HTMLElement | null }) {
      const target = event.target as HTMLElement;
      const s = stack[stack.length - 1];
      if (!s || !container) return;
      if (s.el.contains(target) || container.contains(target)) return;
      event.stopImmediatePropagation();
      const alvo = last.current && s.el?.isConnected ? last.current : s.el;
      alvo?.focus({ preventScroll: true });
    },
  };
}

afterEach(() => {
  cleanup();
});

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation(query => ({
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

class MockIntersectionObserver implements IntersectionObserver {
  readonly root: Element | Document | null = null;
  readonly rootMargin: string = '';
  readonly scrollMargin: string = '';
  readonly thresholds: readonly number[] = [];
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
  takeRecords = vi.fn();
}

global.IntersectionObserver = MockIntersectionObserver as unknown as typeof IntersectionObserver;

class MockResizeObserver implements ResizeObserver {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}

global.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver;

vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn(() => ({
    auth: {
      getSession: vi.fn(() => Promise.resolve({ data: { session: null }, error: null })),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    },
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      update: vi.fn().mockReturnThis(),
      delete: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
    })),
    rpc: vi.fn().mockReturnThis(),
    functions: {
      invoke: vi.fn(),
    },
  })),
}));

// TEMPORARIO DE DIAGNOSTICO
afterEach(() => {
  const tr = (globalThis as any).__trace || [];
  if (tr.length) process.stderr.write("DBGTRACE " + tr.length + " :: " + tr.slice(0, 20).join(" | ") + "\n");
  (globalThis as any).__trace = [];
  const e = (globalThis as any).__uncaught || [];
  if (e.length) process.stderr.write("DBGUNCAUGHT " + e.slice(0,3).join(" || ") + "\n");
});
