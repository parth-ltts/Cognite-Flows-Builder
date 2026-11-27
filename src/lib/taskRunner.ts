export interface TaskRunner {
  schedule<T>(task: () => Promise<T>): Promise<T>;
}

export const DEFAULT_MAX_CONCURRENT_TASKS = 15;

/**
 * Runs at most `maxConcurrent` tasks at once; the rest wait in a FIFO queue.
 * Used to keep concurrent CDF requests under the Data Modeling limits (429s).
 */
export class ConcurrencyLimitedTaskRunner implements TaskRunner {
  private active = 0;
  private readonly queue: Array<() => void> = [];
  private readonly maxConcurrent: number;

  constructor(maxConcurrent: number = DEFAULT_MAX_CONCURRENT_TASKS) {
    this.maxConcurrent = Math.max(1, maxConcurrent);
  }

  schedule<T>(task: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const run = () => {
        this.active += 1;
        Promise.resolve()
          .then(task)
          .then(resolve, reject)
          .finally(() => {
            this.active -= 1;
            this.queue.shift()?.();
          });
      };

      if (this.active < this.maxConcurrent) {
        run();
      } else {
        this.queue.push(run);
      }
    });
  }
}

export const cdfTaskRunner: TaskRunner = new ConcurrencyLimitedTaskRunner();
