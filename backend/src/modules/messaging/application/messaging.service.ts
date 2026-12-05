import { Inject, Injectable } from '@nestjs/common';
import {
  MESSAGE_BROKER,
  type BrokerStatus,
  type EventHandler,
  type MessageBroker,
  type PingResult,
} from './ports/message-broker.port.js';
import { WORKER_WAKE, type WorkerWake } from './ports/worker-wake.port.js';

@Injectable()
export class MessagingService {
  constructor(
    @Inject(MESSAGE_BROKER) private readonly broker: MessageBroker,
    @Inject(WORKER_WAKE) private readonly worker: WorkerWake,
  ) {}

  status(): BrokerStatus {
    return this.broker.status();
  }

  ping(): Promise<PingResult> {
    return this.broker.ping();
  }

  async sendCommand(
    type: string,
    data: Record<string, unknown>,
  ): Promise<void> {
    await this.broker.publishCommand(type, data);
    this.worker.wake();
  }

  onEvent(type: string, handler: EventHandler): void {
    this.broker.onEvent(type, handler);
  }
}
