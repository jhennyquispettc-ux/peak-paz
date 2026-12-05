import type { Envelope } from '../../domain/messaging.contracts.js';

export type EventHandler = (event: Envelope) => Promise<void>;

export interface BrokerStatus {
  configured: boolean;
  connected: boolean;
}

export interface PingResult {
  service: string;
  version: string;
  roundTripMs: number;
}

export interface MessageBroker {
  status(): BrokerStatus;
  ping(): Promise<PingResult>;
  publishCommand(type: string, data: Record<string, unknown>): Promise<void>;
  onEvent(type: string, handler: EventHandler): void;
}

export const MESSAGE_BROKER = Symbol('MESSAGE_BROKER');
