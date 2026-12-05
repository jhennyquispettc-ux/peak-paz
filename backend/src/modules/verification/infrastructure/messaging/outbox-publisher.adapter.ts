import { Injectable } from '@nestjs/common';
import { Outbox } from '@nestjs/outbox';
import { EntityManager } from 'typeorm';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type {
  OutboxMessage,
  OutboxPublisher,
} from '../../application/ports/outbox-publisher.port.js';

@Injectable()
export class OutboxPublisherAdapter implements OutboxPublisher {
  constructor(private readonly outbox: Outbox<EntityManager>) {}

  async add(tx: TransactionContext, message: OutboxMessage): Promise<void> {
    await this.outbox.add(tx as EntityManager, message);
  }

  notify(): void {
    this.outbox.notify();
  }
}
