import { useMemo, useState, type ReactNode } from 'react';

import { DEFAULT_ASSETS_STATE, type AssetsState } from './assetsState';
import { AssetsStateContext } from './assetsStateContext';

/** Render once near the root of the view tree: it owns the shared UI state. */
export function AssetsStateProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AssetsState>(DEFAULT_ASSETS_STATE);
  const value = useMemo(() => ({ state, setState }), [state]);
  return <AssetsStateContext.Provider value={value}>{children}</AssetsStateContext.Provider>;
}
