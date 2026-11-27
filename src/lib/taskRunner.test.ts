import { describe, expect, it } from 'vitest';

import { ConcurrencyLimitedTaskRunner } from './taskRunner';

describe(ConcurrencyLimitedTaskRunner.name, () => {
  it('returns the result of the scheduled task', async () => {
    // Arrange
    const runner = new ConcurrencyLimitedTaskRunner(2);

    // Act
    const result = await runner.schedule(() => Promise.resolve(42));

    // Assert
    expect(result).toBe(42);
  });

  it('rejects when the scheduled task fails and keeps running later tasks', async () => {
    // Arrange
    const runner = new ConcurrencyLimitedTaskRunner(1);

    // Act
    const failing = runner.schedule(() => Promise.reject(new Error('boom')));
    const next = runner.schedule(() => Promise.resolve('ok'));

    // Assert
    await expect(failing).rejects.toThrow('boom');
    await expect(next).resolves.toBe('ok');
  });

  it('never runs more than the maximum number of tasks at once', async () => {
    // Arrange
    const runner = new ConcurrencyLimitedTaskRunner(2);
    const tracker = { running: 0, peak: 0 };

    // Act
    await Promise.all(Array.from({ length: 6 }, () => runner.schedule(() => trackedTask(tracker))));

    // Assert
    expect(tracker.peak).toBe(2);
  });

  it('starts queued tasks in the order they were scheduled', async () => {
    // Arrange
    const runner = new ConcurrencyLimitedTaskRunner(1);
    const order: number[] = [];

    // Act
    await Promise.all([1, 2, 3].map((n) => runner.schedule(() => Promise.resolve(order.push(n)))));

    // Assert
    expect(order).toEqual([1, 2, 3]);
  });

  it('treats a limit below one as one', async () => {
    // Arrange
    const runner = new ConcurrencyLimitedTaskRunner(0);
    const tracker = { running: 0, peak: 0 };

    // Act
    await Promise.all(Array.from({ length: 3 }, () => runner.schedule(() => trackedTask(tracker))));

    // Assert
    expect(tracker.peak).toBe(1);
  });
});

async function trackedTask(tracker: { running: number; peak: number }): Promise<void> {
  tracker.running += 1;
  tracker.peak = Math.max(tracker.peak, tracker.running);
  await new Promise((resolve) => setTimeout(resolve, 5));
  tracker.running -= 1;
}
