export type RetryOptions = {
  /** Number of retries after the first attempt. */
  retries: number;
  baseDelayMs: number;
  sleep: (ms: number) => Promise<void>;
};

export const defaultRetryOptions: RetryOptions = {
  retries: 3,
  baseDelayMs: 500,
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

const TRANSIENT_STATUSES = new Set([408, 425, 429]);

function readStatus(error: unknown): number | null {
  if (typeof error !== 'object' || error === null || !('status' in error)) return null;
  return typeof error.status === 'number' ? error.status : null;
}

export function isTransientError(error: unknown): boolean {
  const status = readStatus(error);
  if (status === null) return false;
  return TRANSIENT_STATUSES.has(status) || status >= 500;
}

/** Retries `task` on transient HTTP failures (408/425/429/5xx) with exponential backoff. */
export async function withRetry<T>(task: () => Promise<T>, options: RetryOptions = defaultRetryOptions): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await task();
    } catch (error) {
      if (attempt >= options.retries || !isTransientError(error)) throw error;
      await options.sleep(options.baseDelayMs * 2 ** attempt);
    }
  }
}
