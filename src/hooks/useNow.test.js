import { describe, expect, it, vi, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { formatAge, useNow } from './useNow';

describe('formatAge', () => {
  it('should say never for a missing age', () => {
    expect(formatAge(null)).toBe('never');
  });

  it('should format seconds, minutes, hours and days', () => {
    expect(formatAge(2000)).toBe('just now');
    expect(formatAge(12_000)).toBe('12s ago');
    expect(formatAge(4 * 60_000)).toBe('4m ago');
    expect(formatAge(3 * 3600_000)).toBe('3h ago');
    expect(formatAge(2 * 86_400_000)).toBe('2d ago');
  });

  it('should not go negative when clocks disagree', () => {
    expect(formatAge(-5000)).toBe('just now');
  });
});

describe('useNow', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('should tick forward on its interval', () => {
    vi.useFakeTimers({ now: 1000 });
    const { result } = renderHook(() => useNow(1000));

    expect(result.current).toBe(1000);
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(result.current).toBe(4000);
  });
});
