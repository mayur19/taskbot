/**
 * Marker for work that is specified but not built yet. Every stub in the
 * code base throws this error with the task ID that will replace it, so
 * `grep -rn TB-` shows exactly what is outstanding.
 */
export class NotImplementedError extends Error {
  readonly taskId: string;

  constructor(taskId: string, what: string) {
    super(`not implemented: ${what} (see ${taskId} in docs/TASKS.md)`);
    this.name = "NotImplementedError";
    this.taskId = taskId;
  }
}

export function notImplemented(taskId: string, what: string): never {
  throw new NotImplementedError(taskId, what);
}

export function isNotImplemented(err: unknown): err is NotImplementedError {
  return err instanceof NotImplementedError;
}
