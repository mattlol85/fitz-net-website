import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { fetchNodes } from '../services/nodeService';
import { useAiFleet } from './useAiFleet';

vi.mock('../services/nodeService', () => ({ fetchNodes: vi.fn() }));

describe('useAiFleet', () => {
  beforeEach(() => {
    fetchNodes.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should load the roster and mark it loaded', async () => {
    fetchNodes.mockResolvedValue([{ id: 'a', status: 'ONLINE' }]);
    const { result } = renderHook(() => useAiFleet());

    expect(result.current.loaded).toBe(false);
    await waitFor(() => expect(result.current.loaded).toBe(true));
    expect(result.current.nodes).toEqual([{ id: 'a', status: 'ONLINE' }]);
  });

  it('should keep the last roster and report the error when a poll fails', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    fetchNodes.mockResolvedValueOnce([{ id: 'a', status: 'ONLINE' }]).mockRejectedValueOnce(new Error('offline'));
    const { result } = renderHook(() => useAiFleet(1000));
    await waitFor(() => expect(result.current.nodes).toHaveLength(1));

    await act(async () => {
      vi.advanceTimersByTime(1000);
    });

    await waitFor(() => expect(result.current.error).toBe('offline'));
    expect(result.current.nodes).toHaveLength(1);
  });

  it('should treat a non-array response as an empty roster', async () => {
    fetchNodes.mockResolvedValue(null);
    const { result } = renderHook(() => useAiFleet());

    await waitFor(() => expect(result.current.loaded).toBe(true));
    expect(result.current.nodes).toEqual([]);
  });
});
