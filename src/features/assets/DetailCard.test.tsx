import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { DetailCard } from './DetailCard';

describe(DetailCard.name, () => {
  it('labels the region and shows its content', () => {
    // Act
    render(
      <DetailCard label="Details for Pump A">
        <p>Body</p>
      </DetailCard>
    );

    // Assert
    expect(screen.getByRole('region', { name: 'Details for Pump A' })).toContainElement(screen.getByText('Body'));
  });

  it('stretches its children to the full width, so sections and their separators do not shrink to their content', () => {
    // Act
    render(
      <DetailCard label="Details">
        <p>Body</p>
      </DetailCard>
    );

    // Assert
    expect(screen.getByText('Body').parentElement).toHaveClass('flex', 'flex-col', 'items-stretch');
  });
});
