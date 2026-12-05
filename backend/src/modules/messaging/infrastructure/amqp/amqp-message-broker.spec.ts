import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import amqp from 'amqplib';
import { MessagingUnavailableError } from '../../domain/messaging.errors.js';
import { AmqpMessageBroker } from './amqp-message-broker.js';

vi.mock('amqplib', () => ({ default: { connect: vi.fn() } }));

type Listener = (...args: unknown[]) => void;

function envelope(overrides: Record<string, unknown> = {}) {
  return Buffer.from(
    JSON.stringify({
      id: 'e-1',
      type: 'email.sent',
      version: 1,
      occurredAt: new Date().toISOString(),
      correlationId: null,
      data: {},
      ...overrides,
    }),
  );
}

function createChannel() {
  const consumers = new Map<string, (message: unknown) => void>();
  const listeners = new Map<string, Listener>();
  const channel = {
    on: vi.fn((event: string, listener: Listener) => {
      listeners.set(event, listener);
    }),
    assertExchange: vi.fn(async () => undefined),
    assertQueue: vi.fn(async () => undefined),
    bindQueue: vi.fn(async () => undefined),
    prefetch: vi.fn(async () => undefined),
    consume: vi.fn(
      async (queue: string, handler: (message: unknown) => void) => {
        consumers.set(queue, handler);
        return { consumerTag: queue };
      },
    ),
    publish: vi.fn(
      (
        _exchange: string,
        _key: string,
        _content: Buffer,
        _options: unknown,
        callback: (error?: Error) => void,
      ) => {
        callback();
        return true;
      },
    ),
    ack: vi.fn(),
    nack: vi.fn(),
  };
  return { channel, consumers, listeners };
}

function createConnection(channel: unknown) {
  const listeners = new Map<string, Listener>();
  const connection = {
    on: vi.fn((event: string, listener: Listener) => {
      listeners.set(event, listener);
    }),
    createConfirmChannel: vi.fn(async () => channel),
    close: vi.fn(async () => undefined),
  };
  return { connection, listeners };
}

function config(url: string | undefined) {
  return { get: vi.fn(() => url) } as unknown as ConfigService;
}

async function connected() {
  const fake = createChannel();
  const link = createConnection(fake.channel);
  vi.mocked(amqp.connect).mockResolvedValue(link.connection as never);
  const broker = new AmqpMessageBroker(config('amqp://test'));
  broker.onApplicationBootstrap();
  await vi.waitFor(() => expect(broker.status().connected).toBe(true));
  return { broker, ...fake, ...link };
}

Logger.overrideLogger(false);

describe('AmqpMessageBroker', () => {
  beforeEach(() => {
    vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.mocked(amqp.connect).mockReset();
  });

  it('no se conecta ni publica si no hay URL configurada', async () => {
    const broker = new AmqpMessageBroker(config(undefined));
    broker.onApplicationBootstrap();
    expect(amqp.connect).not.toHaveBeenCalled();
    expect(broker.status()).toEqual({ configured: false, connected: false });
    await expect(broker.ping()).rejects.toBeInstanceOf(
      MessagingUnavailableError,
    );
    await expect(broker.publishCommand('x', {})).rejects.toBeInstanceOf(
      MessagingUnavailableError,
    );
  });

  it('declara la topología y queda conectado', async () => {
    const { broker, channel } = await connected();
    expect(broker.status()).toEqual({ configured: true, connected: true });
    expect(channel.assertExchange).toHaveBeenCalledTimes(2);
    expect(channel.assertQueue).toHaveBeenCalledTimes(3);
    expect(channel.prefetch).toHaveBeenCalled();
  });

  it('publica comandos persistentes con su clave de enrutamiento', async () => {
    const { broker, channel } = await connected();
    await broker.publishCommand('email.send', { to: 'a@test.com' });
    const [, key, content, options] = channel.publish.mock.calls[0];
    expect(key).toBe('command.email.send');
    expect(JSON.parse(String(content)).data).toEqual({ to: 'a@test.com' });
    expect(options).toMatchObject({ persistent: true });
  });

  it('traduce un fallo de publicación a servicio no disponible', async () => {
    const { broker, channel } = await connected();
    channel.publish.mockImplementationOnce(
      (
        _e: string,
        _k: string,
        _c: Buffer,
        _o: unknown,
        cb: (e?: Error) => void,
      ) => {
        cb(new Error('nack'));
        return false;
      },
    );
    await expect(broker.publishCommand('x', {})).rejects.toBeInstanceOf(
      MessagingUnavailableError,
    );
    channel.publish.mockImplementationOnce(
      (
        _e: string,
        _k: string,
        _c: Buffer,
        _o: unknown,
        cb: (e?: Error) => void,
      ) => {
        cb(new Error('nack'));
        return false;
      },
    );
    await expect(broker.ping()).rejects.toBeInstanceOf(
      MessagingUnavailableError,
    );
  });

  it('responde al ping con la respuesta del servicio', async () => {
    const { broker, channel, consumers } = await connected();
    const result = broker.ping();
    const sent = JSON.parse(String(channel.publish.mock.calls[0][2]));
    consumers.get('amq.rabbitmq.reply-to')?.({
      content: envelope({
        type: 'system.pong',
        correlationId: sent.id,
        data: { service: 'verification', version: '1.2.3' },
      }),
    });
    const pong = await result;
    expect(pong).toMatchObject({ service: 'verification', version: '1.2.3' });
  });

  it('ignora respuestas nulas, de otro tipo o sin correlación', async () => {
    const { broker, consumers } = await connected();
    const reply = consumers.get('amq.rabbitmq.reply-to');
    reply?.(null);
    reply?.({ content: envelope({ type: 'otro', correlationId: 'x' }) });
    reply?.({
      content: envelope({ type: 'system.pong', correlationId: null }),
    });
    reply?.({ content: Buffer.from('no es json') });
    expect(broker.status().connected).toBe(true);
  });

  it('falla el ping si el servicio no responde a tiempo', async () => {
    const { broker } = await connected();
    vi.useFakeTimers();
    const result = broker.ping();
    const assertion = expect(result).rejects.toBeInstanceOf(
      MessagingUnavailableError,
    );
    await vi.advanceTimersByTimeAsync(5001);
    await assertion;
  });

  describe('eventos entrantes', () => {
    it('entrega el evento a su manejador y lo confirma', async () => {
      const { broker, channel, consumers } = await connected();
      const handler = vi.fn(async () => undefined);
      broker.onEvent('email.sent', handler);
      consumers.get('backend.verification.events')?.({
        content: envelope(),
        properties: { messageId: 'e-1' },
        fields: { redelivered: false },
      });
      await vi.waitFor(() => expect(channel.ack).toHaveBeenCalled());
      expect(handler).toHaveBeenCalled();
    });

    it('descarta eventos inválidos o sin manejador', async () => {
      const { channel, consumers } = await connected();
      const consume = consumers.get('backend.verification.events');
      consume?.(null);
      consume?.({ content: Buffer.from('basura') });
      consume?.({ content: envelope({ type: 'desconocido' }) });
      await vi.waitFor(() => expect(channel.nack).toHaveBeenCalledTimes(2));
      expect(channel.nack).toHaveBeenCalledWith(
        expect.anything(),
        false,
        false,
      );
    });

    it('reencola una vez un evento fallido y luego lo descarta', async () => {
      const { broker, channel, consumers } = await connected();
      broker.onEvent('email.sent', async () => {
        throw new Error('fallo del manejador');
      });
      const consume = consumers.get('backend.verification.events');
      consume?.({
        content: envelope(),
        properties: { messageId: 'e-1' },
        fields: { redelivered: false },
      });
      consume?.({
        content: envelope(),
        properties: { messageId: 'e-1' },
        fields: { redelivered: true },
      });
      await vi.waitFor(() => expect(channel.nack).toHaveBeenCalledTimes(2));
      expect(channel.nack.mock.calls[0][2]).toBe(true);
      expect(channel.nack.mock.calls[1][2]).toBe(false);
    });

    it('tolera que el canal ya esté cerrado al rechazar', async () => {
      const { broker, channel, consumers } = await connected();
      broker.onEvent('email.sent', async () => {
        throw new Error('fallo');
      });
      channel.nack.mockImplementation(() => {
        throw new Error('canal cerrado');
      });
      consumers.get('backend.verification.events')?.({
        content: envelope(),
        properties: { messageId: 'e-1' },
        fields: { redelivered: false },
      });
      await vi.waitFor(() => expect(channel.nack).toHaveBeenCalled());
    });
  });

  describe('conexión', () => {
    it('reintenta tras un fallo de conexión', async () => {
      vi.useFakeTimers();
      vi.mocked(amqp.connect).mockRejectedValueOnce(new Error('sin broker'));
      const fake = createChannel();
      const link = createConnection(fake.channel);
      vi.mocked(amqp.connect).mockResolvedValue(link.connection as never);
      const broker = new AmqpMessageBroker(config('amqp://test'));
      broker.onApplicationBootstrap();
      await vi.advanceTimersByTimeAsync(3100);
      expect(amqp.connect).toHaveBeenCalledTimes(2);
      expect(broker.status().connected).toBe(true);
      await broker.onModuleDestroy();
    });

    it('reconecta y falla los pings pendientes cuando se cierra la conexión', async () => {
      const { broker, listeners, connection } = await connected();
      const pending = broker.ping();
      const assertion = expect(pending).rejects.toBeInstanceOf(
        MessagingUnavailableError,
      );
      vi.useFakeTimers();
      listeners.get('close')?.();
      await assertion;
      expect(broker.status().connected).toBe(false);
      listeners.get('error')?.(new Error('x'));
      await vi.advanceTimersByTimeAsync(3100);
      expect(amqp.connect).toHaveBeenCalledTimes(2);
      expect(connection.on).toHaveBeenCalled();
      await broker.onModuleDestroy();
    });

    it('ignora el cierre de una conexión que ya no es la actual', async () => {
      const { broker, listeners } = await connected();
      await broker.onModuleDestroy();
      listeners.get('close')?.();
      expect(amqp.connect).toHaveBeenCalledTimes(1);
    });

    it('cierra la conexión si se detiene mientras se conectaba', async () => {
      const fake = createChannel();
      const link = createConnection(fake.channel);
      let release: (value: unknown) => void = () => undefined;
      vi.mocked(amqp.connect).mockReturnValue(
        new Promise((resolve) => {
          release = resolve;
        }) as never,
      );
      const broker = new AmqpMessageBroker(config('amqp://test'));
      broker.onApplicationBootstrap();
      await broker.onModuleDestroy();
      release(link.connection);
      await vi.waitFor(() => expect(link.connection.close).toHaveBeenCalled());
      expect(broker.status().connected).toBe(false);
    });

    it('registra los errores del canal', async () => {
      const { listeners, channel } = await connected();
      channel.on.mock.calls.find(([event]) => event === 'error')?.[1](
        new Error('canal'),
      );
      expect(listeners.has('error')).toBe(true);
    });
  });
});
