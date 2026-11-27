import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { StatTile } from './StatTile';

describe(StatTile.name, () => {
  it('shows the label and the value', () => {
    // Act
    render(
      <ul>
        <StatTile label="Assets" value={42} />
      </ul>
    );

    // Assert
    const tile = screen.getByRole('listitem');
    expect(tile).toHaveTextContent('Assets');
    expect(tile).toHaveTextContent('42');
  });

  it('shows the whole number exactly, with thousands separators', () => {
    // Act
    render(
      <ul>
        <StatTile label="Time series" value={1_234_567} />
      </ul>
    );

    // Assert
    expect(screen.getByText('1,234,567')).toBeInTheDocument();
  });

  it('lists the label before the value, so a screen reader hears what the number counts', () => {
    // Act
    render(
      <ul>
        <StatTile label="Files" value={7} />
      </ul>
    );

    // Assert
    expect(screen.getByRole('listitem').textContent).toBe('Files7');
  });

  it('uses proportional digits for the large value, not tabular ones', () => {
    // Act
    render(
      <ul>
        <StatTile label="Files" value={121} />
      </ul>
    );

    // Assert
    expect(screen.getByText('121')).not.toHaveClass('tabular-nums');
  });
});
