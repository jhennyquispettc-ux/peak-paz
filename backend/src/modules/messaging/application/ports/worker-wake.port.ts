export interface WorkerWake {
  wake(): void;
}

export const WORKER_WAKE = Symbol('WORKER_WAKE');
