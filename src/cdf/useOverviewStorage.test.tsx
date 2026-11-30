import { act, renderHook, waitFor } from '@testing-library/react';
import type { ComponentType, ReactNode } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';

import type { Overview } from './types';
import { useOverviewStorage } from './useOverviewStorage';

import { makeQueryClient, makeServices, makeServicesWrapper } from '@/__mocks__/cdfServices';

const OVERVIEW: Overview = {
  totals: { assets: 1103, timeSeries: 363, activities: 2850, files: 25 },
  unlinked: { timeSeries: 0, activities: 0, files: 15 },
};

describe(useOverviewStorage.name, () => {
  let mocks: ReturnType<typeof makeServices>;
  let wrapper: ComponentType<{ children: ReactNode }>;

  beforeEach(() => {
    mocks = makeServices();
    mocks.catalog.overview.mockResolvedValue(OVERVIEW);
    wrapper = makeServicesWrapper(makeQueryClient(), () => mocks.services);
  });

  it('is pending until the counts have loaded, then returns them', async () => {
    // Act
    const { result } = renderHook(() => useOverviewStorage(), { wrapper });

    // Assert
    expect(result.current.status).toBe('pending');
    await waitFor(() => expect(result.current.status).toBe('success'));
    expect(result.current.data).toEqual(OVERVIEW);
  });

  it('reports the error when loading fails', async () => {
    // Arrange
    const failure = new Error('Forbidden');
    mocks.catalog.overview.mockRejectedValue(failure);

    // Act
    const { result } = renderHook(() => useOverviewStorage(), { wrapper });

    // Assert
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.error).toBe(failure);
    expect(result.current.data).toBeUndefined();
  });

  it('loads again when refetch is called', async () => {
    // Arrange
    const { result } = renderHook(() => useOverviewStorage(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('success'));

    // Act
    act(() => result.current.refetch());

    // Assert
    await waitFor(() => expect(mocks.catalog.overview).toHaveBeenCalledTimes(2));
  });

  it('shares one request between consumers of the same project', async () => {
    // Arrange
    const first = renderHook(() => useOverviewStorage(), { wrapper });
    await waitFor(() => expect(first.result.current.status).toBe('success'));

    // Act
    const second = renderHook(() => useOverviewStorage(), { wrapper });

    // Assert
    await waitFor(() => expect(second.result.current.status).toBe('success'));
    expect(mocks.catalog.overview).toHaveBeenCalledTimes(1);
  });

  it('does not reuse counts cached for another project', async () => {
    // Arrange
    const first = renderHook(() => useOverviewStorage(), { wrapper });
    await waitFor(() => expect(first.result.current.status).toBe('success'));
    mocks.services.scope = 'project-b';

    // Act
    const second = renderHook(() => useOverviewStorage(), { wrapper });

    // Assert
    await waitFor(() => expect(second.result.current.status).toBe('success'));
    expect(mocks.catalog.overview).toHaveBeenCalledTimes(2);
  });
});
