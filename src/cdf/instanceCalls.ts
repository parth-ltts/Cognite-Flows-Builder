import { defaultRetryOptions, withRetry, type RetryOptions } from '@/lib/retry';
import { cdfTaskRunner, type TaskRunner } from '@/lib/taskRunner';

export type CallDeps = {
  taskRunner: TaskRunner;
  retry: RetryOptions;
};

export const defaultCallDeps: CallDeps = { taskRunner: cdfTaskRunner, retry: defaultRetryOptions };

/** Runs one CDF request under the concurrency cap, retrying transient failures. */
export type Caller = <T>(call: () => Promise<T>) => Promise<T>;

/** Each attempt is its own scheduled task, so back-off between retries does not hold a concurrency slot. */
export function createCaller({ taskRunner, retry }: CallDeps): Caller {
  return (call) => withRetry(() => taskRunner.schedule(call), retry);
}

export function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let start = 0; start < items.length; start += size) chunks.push(items.slice(start, start + size));
  return chunks;
}
