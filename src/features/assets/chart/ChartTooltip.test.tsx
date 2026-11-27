import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ChartTooltip } from './ChartTooltip';

import type { SeriesPoint } from '@/cdf/types';

const AT = Date.UTC(2024, 0, 2, 3, 4);

describe(ChartTooltip.name, () => {
  it('renders nothing when the pointer is not on the chart', () => {
    // Act
    const { container } = render(<ChartTooltip active={false} payload={[entry(point(42.5))]} unit="bar" seriesName="Pressure" />);

    // Assert
    expect(container).toBeEmptyDOMElement();
  });

  it('renders nothing without a payload', () => {
    // Act
    const { container } = render(<ChartTooltip active payload={[]} unit="bar" seriesName="Pressure" />);

    // Assert
    expect(container).toBeEmptyDOMElement();
  });

  it('ignores a payload that is not a plotted point', () => {
    // Act
    const { container } = render(<ChartTooltip active payload={[{ payload: { nope: true } }]} unit={null} seriesName="Pressure" />);

    // Assert
    expect(container).toBeEmptyDOMElement();
  });

  it('shows the value first with its unit, then the series name and the time', () => {
    // Act
    render(<ChartTooltip active payload={[entry(point(42.5))]} unit="bar" seriesName="Pressure" />);

    // Assert
    expect(screen.getByText('42.5 bar')).toBeInTheDocument();
    expect(screen.getByText('Pressure')).toBeInTheDocument();
    expect(screen.getByText('2024-01-02 03:04 UTC')).toBeInTheDocument();
    const text = screen.getByRole('tooltip').textContent ?? '';
    expect(text.indexOf('42.5 bar')).toBeLessThan(text.indexOf('Pressure'));
  });

  it('shows the value without a unit when there is none', () => {
    // Act
    render(<ChartTooltip active payload={[entry(point(1234.5678))]} unit={null} seriesName="Flow" />);

    // Assert
    expect(screen.getByText('1,235')).toBeInTheDocument();
  });

  it('shows the state name for a state series', () => {
    // Act
    render(<ChartTooltip active payload={[entry(point(1, 'ON'))]} unit={null} seriesName="Pump" />);

    // Assert
    expect(screen.getByText('ON')).toBeInTheDocument();
  });

  it('reads the series name from textContent so markup in a name is not interpreted', () => {
    // Act
    render(<ChartTooltip active payload={[entry(point(1))]} unit={null} seriesName="<img src=x onerror=alert(1)>" />);

    // Assert
    expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeInTheDocument();
    expect(document.querySelector('img')).toBeNull();
  });
});

function point(value: number, label: string | null = null): SeriesPoint {
  return { timestamp: AT, value, label };
}

function entry(payload: SeriesPoint) {
  return { payload };
}
