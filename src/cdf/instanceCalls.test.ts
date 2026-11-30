import { describe, expect, it, vi } from 'vitest';

import { chunk, createCaller } from './instanceCalls';

import { ConcurrencyLimitedTaskRunner } from '@/lib/taskRunner';

describe(createCaller.name, () => {
  it('returns the result of the call', async () => {
    // Arrange
    const call = makeCaller();

    // Act / Assert
    await expect(call(() => Promise.resolve('ok'))).resolves.toBe('ok');
  });

  it('retries a transient failure', async () => {
    // Arrange
    const call = makeCaller();
    const request = vi.fn<() => Promise<string>>().mockRejectedValueOnce({ status: 429 }).mockResolvedValue('ok');

    // Act
    const result = await call(request);

    // Assert
    expect(result).toBe('ok');
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('rejects with the original error on a permanent failure, without retrying', async () => {
    // Arrange
    const call = makeCaller();
    const failure = { status: 403 };
    const request = vi.fn<() => Promise<string>>().mockRejectedValue(failure);

    // Act / Assert
    await expect(call(request)).rejects.toBe(failure);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('never runs more calls at once than the task runner allows', async () => {
    // Arrange
    const call = createCaller({
      taskRunner: new ConcurrencyLimitedTaskRunner(2),
      retry: { retries: 0, baseDelayMs: 1, maxDelayMs: 1, sleep: () => Promise.resolve(), random: () => 1 },
    });
    const tracker = { running: 0, peak: 0 };
    const task = async () => {
      tracker.running += 1;
      tracker.peak = Math.max(tracker.peak, tracker.running);
      await new Promise((resolve) => setTimeout(resolve, 5));
      tracker.running -= 1;
    };

    // Act
    await Promise.all(Array.from({ length: 6 }, () => call(task)));

    // Assert
    expect(tracker.peak).toBe(2);
  });
});

describe(chunk.name, () => {
  it('splits a list into pieces of at most the given size', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });

  it('returns no pieces for an empty list', () => {
    expect(chunk([], 3)).toEqual([]);
  });
});

function makeCaller() {
  return createCaller({
    taskRunner: new ConcurrencyLimitedTaskRunner(4),
    retry: { retries: 2, baseDelayMs: 1, maxDelayMs: 1, sleep: () => Promise.resolve(), random: () => 1 },
  });
}
