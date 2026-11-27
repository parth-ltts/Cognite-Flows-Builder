import { createContext, useContext } from 'react';

import type { AssetsState } from './assetsState';

export type AssetsStateStorage = {
  state: AssetsState;
  setState: (next: AssetsState) => void;
};

export const AssetsStateContext = createContext<AssetsStateStorage | null>(null);

/** Shared storage for the host-synced UI state. Every consumer sees the same value. */
export function useAssetsState(): AssetsStateStorage {
  const storage = useContext(AssetsStateContext);
  if (!storage) throw new Error('useAssetsState must be used inside AssetsStateProvider');
  return storage;
}
