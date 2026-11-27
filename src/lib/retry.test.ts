import { describe, expect, it, vi } from 'vitest';

import { isTransientError, withRetry, type RetryOptions } from './retry';

describe(isTransientError.name, () => {
  it.each([408, 425, 429, 500, 503])('treats status %i as transient', (status) => {
    expect(isTransientError({ status })).toBe(true);
  });

  it.each([400, 401, 403, 404])('treats status %i as permanent', (status) => {
    expect(isTransientError({ status })).toBe(false);
  });

  it('treats errors without a numeric status as permanent', () => {
    expect(isTransientError(new Error('x'))).toBe(false);
    expect(isTransientError({ status: 'nope' })).toBe(false);
    expect(isTransientError(null)).toBe(false);
  });
});

describe(withRetry.name, () => {
  it('returns the result without sleeping when the first attempt succeeds', async () => {
    // Arrange
    const options = makeOptions();

    // Act
    const result = await withRetry(() => Promise.resolve('ok'), options);

    // Assert
    expect(result).toBe('ok');
    expect(options.sleep).not.toHaveBeenCalled();
  });

  it('retries transient failures with exponential backoff and then succeeds', async () => {
    // Arrange
    const options = makeOptions();
    const task = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce({ status: 429 })
      .mockRejectedValueOnce({ status: 503 })
      .mockResolvedValue('done');

    // Act
    const result = await withRetry(task, options);

    // Assert
    expect(result).toBe('done');
    expect(task).toHaveBeenCalledTimes(3);
    expect(options.sleep).toHaveBeenNthCalledWith(1, 100);
    expect(options.sleep).toHaveBeenNthCalledWith(2, 200);
  });

  it('gives up after the configured number of retries', async () => {
    // Arrange
    const options = makeOptions();
    const failure = { status: 429 };
    const task = vi.fn<() => Promise<string>>().mockRejectedValue(failure);

    // Act / Assert
    await expect(withRetry(task, options)).rejects.toBe(failure);
    expect(task).toHaveBeenCalledTimes(4);
  });

  it('does not retry permanent failures', async () => {
    // Arrange
    const options = makeOptions();
    const failure = { status: 403 };
    const task = vi.fn<() => Promise<string>>().mockRejectedValue(failure);

    // Act / Assert
    await expect(withRetry(task, options)).rejects.toBe(failure);
    expect(task).toHaveBeenCalledTimes(1);
    expect(options.sleep).not.toHaveBeenCalled();
  });
});

function makeOptions(): RetryOptions {
  return { retries: 3, baseDelayMs: 100, sleep: vi.fn(() => Promise.resolve()) };
}
