import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { TypeBadge } from './TypeBadge';

describe(TypeBadge.name, () => {
  it.each(['numeric', 'string', 'state'] as const)('shows the %s type as a badge', (type) => {
    // Act
    render(<TypeBadge type={type} />);

    // Assert
    expect(screen.getByText(type)).toBeInTheDocument();
  });

  it('shows a dash when the type is unknown', () => {
    // Act
    render(<TypeBadge type={null} />);

    // Assert
    expect(screen.getByText('—')).toBeInTheDocument();
  });
});
