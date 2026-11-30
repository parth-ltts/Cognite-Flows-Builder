import { useCallback, useEffect, useRef } from 'react';

import type { HostApi } from '@/host/hostConnectionContext';
import { parseAssetsState, type AssetsState } from '@/state/assetsState';

/** Injected so tests can control debouncing without real time. */
export type Timers = {
  setTimeout: (callback: () => void, ms: number) => unknown;
  clearTimeout: (handle: unknown) => void;
};

/** Typing in the search box changes state on every keystroke; the URL only needs the settled value. */
export const HOST_SYNC_DEBOUNCE_MS = 250;

type Params = {
  state: AssetsState;
  setState: (state: AssetsState) => void;
  api: HostApi | null;
  initialState: string | undefined;
  timers: Timers;
};

/**
 * Owns the host contract for the UI state: seeds it from `initialState` once, and returns an `update`
 * that merges a patch into the latest state and pushes it to the host (debounced).
 */
export function useHostSyncedUpdate({ state, setState, api, initialState, timers }: Params) {
  // Bookkeeping, not UI state: the latest state (so same-tick updates merge instead of
  // overwriting each other), whether the user already changed something, and the pending sync.
  const latestState = useRef(state);
  const changedByUser = useRef(false);
  const seeded = useRef(false);
  const pendingSync = useRef<unknown>(null);

  useEffect(() => {
    latestState.current = state;
  }, [state]);

  useEffect(() => {
    if (seeded.current || !initialState) return;
    seeded.current = true;
    if (changedByUser.current) return; // never overwrite what the user did while the host was connecting
    const restored = parseAssetsState(initialState);
    if (restored) setState(restored);
  }, [initialState, setState]);

  useEffect(
    () => () => {
      if (pendingSync.current !== null) timers.clearTimeout(pendingSync.current);
    },
    [timers]
  );

  return useCallback(
    (patch: Partial<AssetsState>) => {
      changedByUser.current = true;
      const next = { ...latestState.current, ...patch };
      latestState.current = next;
      setState(next);

      if (!api) return;
      if (pendingSync.current !== null) timers.clearTimeout(pendingSync.current);
      pendingSync.current = timers.setTimeout(() => {
        pendingSync.current = null;
        void api.syncInternalState(JSON.stringify(latestState.current));
      }, HOST_SYNC_DEBOUNCE_MS);
    },
    [setState, api, timers]
  );
}
