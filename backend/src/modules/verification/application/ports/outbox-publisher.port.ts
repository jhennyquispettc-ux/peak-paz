import type { TransactionContext } from '../../../../common/application/unit-of-work.js';

export interface OutboxMessage {
  topic: string;
  key: string;
  payload: Record<string, unknown>;
}

export interface OutboxPublisher {
  add(tx: TransactionContext, message: OutboxMessage): Promise<void>;
  notify(): void;
}

export const OUTBOX_PUBLISHER = Symbol('OUTBOX_PUBLISHER');
