import type { ConnectToHostAppResult, HostAppAPI } from '@cognite/app-sdk';
import { CogniteSdkProvider } from '@cognite/app-sdk/react';
import { CogniteClient } from '@cognite/sdk';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ComponentProps, ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { useServices } from './cdfServices';
import { useLatestValuesStorage } from './useLatestValuesStorage';
import { useSeriesStorage } from './useSeriesStorage';

type SdkDeps = NonNullable<ComponentProps<typeof CogniteSdkProvider>['deps']>;

/**
 * The storage hooks normally get their services from the connected CDF client. Every other test swaps
 * the services in; these check the real wiring, with the host connection faked and no request made.
 */
describe('default wiring to the connected CDF client', () => {
  it('builds the catalog and related services for the connected project', async () => {
    // Act
    const { result } = renderHook(() => useServices(), { wrapper: makeWrapper() });

    // Assert
    await waitFor(() => expect(result.current.scope).toBe('publicdatacdm'));
    expect(typeof result.current.catalog.overview).toBe('function');
    expect(typeof result.current.related.asset).toBe('function');
  });

  it('reuses the same services while the client does not change', async () => {
    // Arrange
    const { result, rerender } = renderHook(() => useServices(), { wrapper: makeWrapper() });
    await waitFor(() => expect(result.current.scope).toBe('publicdatacdm'));
    const first = result.current;

    // Act
    rerender();

    // Assert
    expect(result.current).toBe(first);
  });

  it('lets the latest-value storage use the connected client without asking for anything', async () => {
    // Act
    const { result } = renderHook(() => useLatestValuesStorage([]), { wrapper: makeWrapper() });

    // Assert
    await waitFor(() => expect(result.current.status).toBe('idle'));
    expect(result.current.values.size).toBe(0);
  });

  it('lets the series storage use the connected client without asking for anything', async () => {
    // Act
    const { result } = renderHook(() => useSeriesStorage(null), { wrapper: makeWrapper() });

    // Assert
    await waitFor(() => expect(result.current.status).toBe('idle'));
    expect(result.current.data).toBeUndefined();
  });
});

function makeWrapper() {
  const deps: SdkDeps = {
    connectToHostApp: vi.fn<SdkDeps['connectToHostApp']>(() =>
      Promise.resolve({
        api: {
          getProject: vi.fn<HostAppAPI['getProject']>(() => Promise.resolve('publicdatacdm')),
          getBaseUrl: vi.fn<HostAppAPI['getBaseUrl']>(() => Promise.resolve('https://cognite.test')),
          getAccessToken: vi.fn<HostAppAPI['getAccessToken']>(() => Promise.resolve('test-token')),
          getAppId: vi.fn<HostAppAPI['getAppId']>(() => Promise.resolve('test-app-id')),
        } as Partial<HostAppAPI> as HostAppAPI,
      } as Partial<ConnectToHostAppResult> as ConnectToHostAppResult)
    ),
    createClient: vi.fn<SdkDeps['createClient']>((config) => new CogniteClient(config)),
  };
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <CogniteSdkProvider deps={deps}>{children}</CogniteSdkProvider>
      </QueryClientProvider>
    );
  };
}
