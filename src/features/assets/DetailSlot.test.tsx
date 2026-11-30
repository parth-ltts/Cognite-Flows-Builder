import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { DetailSlot } from './DetailSlot';

import type { DetailStorage } from '@/cdf/useDetailStorage';

describe(DetailSlot.name, () => {
  it('asks the user to pick an item while none is selected', () => {
    // Act
    renderSlot({ status: 'idle', data: null, refetch: vi.fn() });

    // Assert
    expect(screen.getByText('Select a thing')).toBeInTheDocument();
    expect(screen.getByText('Pick a thing to see more.')).toBeInTheDocument();
  });

  it('shows a loading placeholder while the selected item loads', () => {
    // Act
    renderSlot({ status: 'loading', data: null, refetch: vi.fn() });

    // Assert
    expect(screen.getByRole('status', { name: 'Loading details' })).toBeInTheDocument();
    expect(screen.queryByText('Select a thing')).not.toBeInTheDocument();
  });

  it('shows the error and loads again when asked', async () => {
    // Arrange
    const refetch = vi.fn();
    renderSlot({ status: 'error', data: null, refetch });

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));

    // Assert
    expect(screen.getByText('Could not load the details of this thing.')).toBeInTheDocument();
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('says so when the selected item no longer exists', () => {
    // Act
    renderSlot({ status: 'not-found', data: null, refetch: vi.fn() });

    // Assert
    expect(screen.getByText('Thing not found')).toBeInTheDocument();
    expect(screen.getByText('It may have been deleted, or you may not have access to it.')).toBeInTheDocument();
  });

  it('renders the loaded item', () => {
    // Act
    renderSlot({ status: 'ready', data: { label: 'Pump A' }, refetch: vi.fn() });

    // Assert
    expect(screen.getByText('Details of Pump A')).toBeInTheDocument();
  });
});

function renderSlot(detail: DetailStorage<{ label: string }>) {
  return render(
    <DetailSlot
      detail={detail}
      noun="thing"
      promptTitle="Select a thing"
      promptDescription="Pick a thing to see more."
      render={(data) => <p>{`Details of ${data.label}`}</p>}
    />
  );
}
