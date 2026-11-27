import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { LoadingView } from './LoadingView';

describe(LoadingView.name, () => {
  it('tells the user what is loading, politely', () => {
    // Act
    render(<LoadingView />);

    // Assert
    expect(screen.getByText('Loading assets, time series, activities and files...')).toBeInTheDocument();
    expect(screen.getByLabelText('Loading assets')).toHaveAttribute('aria-live', 'polite');
  });

  it('shows a placeholder for each of the four totals and for the list, hidden from assistive tech', () => {
    // Act
    const { container } = render(<LoadingView />);

    // Assert
    const hidden = container.querySelectorAll('[aria-hidden="true"]');
    expect(hidden.length).toBeGreaterThanOrEqual(2);
    expect(container.querySelectorAll('[data-slot="skeleton"], .animate-pulse').length).toBeGreaterThan(4);
  });
});
