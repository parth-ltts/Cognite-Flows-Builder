import { vi } from 'vitest';

const CONTAINER_CLASS = 'recharts-responsive-container';

/**
 * happy-dom does no layout, so every element measures 0 x 0 and recharts' ResponsiveContainer draws
 * nothing. Gives only the chart container a size, so it renders while text measurement stays at
 * zero (a real browser would not make every label as wide as the chart). Undo with
 * `vi.restoreAllMocks()`.
 */
export function stubChartLayout(width = 640, height = 260) {
  const original = HTMLElement.prototype.getBoundingClientRect;
  return vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    if (!this.classList.contains(CONTAINER_CLASS)) return original.call(this);
    return { x: 0, y: 0, top: 0, left: 0, right: width, bottom: height, width, height, toJSON: () => ({}) };
  });
}
