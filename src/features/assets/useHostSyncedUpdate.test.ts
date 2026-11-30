import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { HOST_SYNC_DEBOUNCE_MS, useHostSyncedUpdate, type Timers } from './useHostSyncedUpdate';

import type { HostApi } from '@/host/hostConnectionContext';
import { DEFAULT_ASSETS_STATE, type AssetsState } from '@/state/assetsState';

describe(useHostSyncedUpdate.name, () => {
  let setState: ReturnType<typeof vi.fn<(state: AssetsState) => void>>;
  let syncInternalState: ReturnType<typeof vi.fn<HostApi['syncInternalState']>>;
  let api: HostApi;
  let timers: ReturnType<typeof makeTimers>;

  beforeEach(() => {
    setState = vi.fn<(state: AssetsState) => void>();
    syncInternalState = vi.fn<HostApi['syncInternalState']>(() => Promise.resolve(true));
    api = { syncInternalState };
    timers = makeTimers();
  });

  it('merges same-tick updates instead of overwriting the first', () => {
    // Arrange
    const { result } = renderHook(() => useHostSyncedUpdate(params()));

    // Act
    act(() => {
      result.current({ tab: 'files' });
      result.current({ search: 'pump' });
    });

    // Assert
    expect(setState).toHaveBeenLastCalledWith({ ...DEFAULT_ASSETS_STATE, tab: 'files', search: 'pump' });
  });

  it('pushes only the settled state to the host, once', () => {
    // Arrange
    const { result } = renderHook(() => useHostSyncedUpdate(params()));

    // Act
    act(() => {
      result.current({ search: 'p' });
      result.current({ search: 'pu' });
    });
    timers.flush();

    // Assert
    expect(syncInternalState).toHaveBeenCalledTimes(1);
    expect(syncInternalState).toHaveBeenCalledWith(JSON.stringify({ ...DEFAULT_ASSETS_STATE, search: 'pu' }));
    expect(timers.lastDelay()).toBe(HOST_SYNC_DEBOUNCE_MS);
  });

  it('does not touch the host before it is connected', () => {
    // Arrange
    const { result } = renderHook(() => useHostSyncedUpdate(params({ api: null })));

    // Act
    act(() => result.current({ tab: 'files' }));
    timers.flush();

    // Assert
    expect(setState).toHaveBeenCalled();
    expect(syncInternalState).not.toHaveBeenCalled();
  });

  it('restores the state the host handed over, once', () => {
    // Arrange
    const initialState = JSON.stringify({ ...DEFAULT_ASSETS_STATE, tab: 'files' });

    // Act
    renderHook(() => useHostSyncedUpdate(params({ initialState })));

    // Assert
    expect(setState).toHaveBeenCalledWith({ ...DEFAULT_ASSETS_STATE, tab: 'files' });
  });

  it('does not overwrite a change the user made before the host state arrived', () => {
    // Arrange
    const initialState = JSON.stringify({ ...DEFAULT_ASSETS_STATE, tab: 'files' });
    const { result, rerender } = renderHook((props) => useHostSyncedUpdate(props), {
      initialProps: params({ initialState: undefined }),
    });
    act(() => result.current({ search: 'valve' }));
    setState.mockClear();

    // Act
    rerender(params({ initialState }));

    // Assert
    expect(setState).not.toHaveBeenCalled();
  });

  it('ignores a host state it cannot parse', () => {
    // Act
    renderHook(() => useHostSyncedUpdate(params({ initialState: '{not json' })));

    // Assert
    expect(setState).not.toHaveBeenCalled();
  });

  it('cancels the pending sync when unmounted', () => {
    // Arrange
    const { result, unmount } = renderHook(() => useHostSyncedUpdate(params()));
    act(() => result.current({ tab: 'files' }));

    // Act
    unmount();
    timers.flush();

    // Assert
    expect(syncInternalState).not.toHaveBeenCalled();
  });

  function params(overrides: Partial<Parameters<typeof useHostSyncedUpdate>[0]> = {}) {
    return { state: DEFAULT_ASSETS_STATE, setState, api, initialState: undefined, timers, ...overrides };
  }
});

function makeTimers(): Timers & { flush: () => void; lastDelay: () => number | null } {
  const pending = new Map<number, () => void>();
  let next = 1;
  let delay: number | null = null;
  return {
    setTimeout: (callback, ms) => {
      const handle = next++;
      delay = ms;
      pending.set(handle, callback);
      return handle;
    },
    clearTimeout: (handle) => {
      if (typeof handle === 'number') pending.delete(handle);
    },
    flush: () => {
      for (const callback of [...pending.values()]) callback();
      pending.clear();
    },
    lastDelay: () => delay,
  };
}
