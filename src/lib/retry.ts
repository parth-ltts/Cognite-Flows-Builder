export type RetryOptions = {
  /** Number of retries after the first attempt. */
  retries: number;
  baseDelayMs: number;
  /** Upper bound for one wait, including a server-provided `Retry-After`. */
  maxDelayMs: number;
  sleep: (ms: number) => Promise<void>;
  /** Returns a number in [0, 1). Injected so tests are deterministic. */
  random: () => number;
};

export const defaultRetryOptions: RetryOptions = {
  retries: 3,
  baseDelayMs: 500,
  maxDelayMs: 30_000,
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  random: () => Math.random(),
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

/** Reads a `Retry-After` given in seconds from `error.headers`; returns milliseconds, or null. */
export function readRetryAfterMs(error: unknown): number | null {
  if (typeof error !== 'object' || error === null || !('headers' in error)) return null;
  const headers = error.headers;
  if (typeof headers !== 'object' || headers === null) return null;
  const entry = Object.entries(headers).find(([name]) => name.toLowerCase() === 'retry-after');
  if (!entry) return null;
  const seconds = Number(entry[1]);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds * 1000 : null;
}

function delayFor(error: unknown, attempt: number, options: RetryOptions): number {
  const retryAfter = readRetryAfterMs(error);
  if (retryAfter !== null) return Math.min(retryAfter, options.maxDelayMs);
  const backoff = options.baseDelayMs * 2 ** attempt;
  // Equal jitter: wait between half and all of the backoff so concurrent callers drift apart.
  return Math.min(backoff * (0.5 + 0.5 * options.random()), options.maxDelayMs);
}

/**
 * Retries `task` on transient HTTP failures (408/425/429/5xx) with jittered exponential backoff,
 * honouring a `Retry-After` header when the error carries one.
 */
export async function withRetry<T>(task: () => Promise<T>, options: RetryOptions = defaultRetryOptions): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await task();
    } catch (error) {
      if (attempt >= options.retries || !isTransientError(error)) throw error;
      await options.sleep(delayFor(error, attempt, options));
    }
  }
}
