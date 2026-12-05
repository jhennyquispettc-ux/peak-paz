import { Module } from '@nestjs/common';
import { MessagingService } from './application/messaging.service.js';
import { MESSAGE_BROKER } from './application/ports/message-broker.port.js';
import { WORKER_WAKE } from './application/ports/worker-wake.port.js';
import { AmqpMessageBroker } from './infrastructure/amqp/amqp-message-broker.js';
import { MessagingController } from './infrastructure/http/messaging.controller.js';
import { OutboxInfrastructureModule } from './infrastructure/outbox/outbox-infrastructure.module.js';
import { HttpWorkerWake } from './infrastructure/wake/http-worker-wake.js';

@Module({
  imports: [OutboxInfrastructureModule],
  controllers: [MessagingController],
  providers: [
    { provide: MESSAGE_BROKER, useClass: AmqpMessageBroker },
    { provide: WORKER_WAKE, useClass: HttpWorkerWake },
    MessagingService,
  ],
  exports: [MessagingService],
})
export class MessagingModule {}
