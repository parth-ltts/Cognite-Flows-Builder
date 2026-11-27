import type { HostAppAPI } from '@cognite/app-sdk';
import { createContext, useContext } from 'react';

export type HostApi = Pick<HostAppAPI, 'syncInternalState'>;

export type HostConnection = {
  api: HostApi | null;
  /** JSON string the host restored from the URL on this load. */
  initialState?: string;
};

export const HostConnectionContext = createContext<HostConnection>({ api: null });

export function useHostConnection(): HostConnection {
  return useContext(HostConnectionContext);
}
