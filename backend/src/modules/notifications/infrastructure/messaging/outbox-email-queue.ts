import { Injectable } from '@nestjs/common';
import { Outbox } from '@nestjs/outbox';
import { EntityManager } from 'typeorm';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import {
  NOTIFICATION_EMAIL_TOPIC,
  type EmailQueue,
} from '../../application/ports/email-queue.port.js';

@Injectable()
export class OutboxEmailQueue implements EmailQueue {
  constructor(private readonly outbox: Outbox<EntityManager>) {}

  async enqueue(tx: TransactionContext, notificationId: string): Promise<void> {
    await this.outbox.add(tx as EntityManager, {
      topic: NOTIFICATION_EMAIL_TOPIC,
      key: notificationId,
      payload: { notificationId },
    });
  }
}
