import type { ConfigService } from '@nestjs/config';
import { Environment } from '../common/enums/environment.enum.js';
import { AppConfig } from './app.config.js';

const required: Record<string, unknown> = {
  NODE_ENV: Environment.DEVELOPMENT,
  PORT: 3000,
  API_PREFIX: 'api',
  DB_HOST: 'localhost',
  DB_PORT: 5432,
  DB_USER: 'user',
  DB_PASSWORD: 'secret',
  DB_NAME: 'db',
  DB_LOGS: false,
  DB_SSL: false,
  DB_POOL_SIZE: 5,
  JWT_SECRET: 'jwt',
  JWT_EXPIRES_IN: '1h',
  WEATHER_API_URL: 'https://weather.test',
  WEATHER_TIMEOUT_MS: 1000,
  WEATHER_CACHE_MINUTES: 10,
  STORAGE_DRIVER: 'local',
  STORAGE_LOCAL_DIR: 'uploads',
  MAIL_TRANSPORT: 'file',
  SMTP_URL: 'smtp://localhost',
  MAIL_FROM: 'noreply@test.com',
  MAIL_DIRECTORY: 'mail',
  PUBLIC_WEB_URL: 'https://web.test/',
  RATE_LIMIT_ENABLED: true,
  TRUST_PROXY_HOPS: 1,
  PAYMENT_DRIVER: 'fake',
  PAYMENT_RETURN_URL: 'https://web.test/ok',
  PAYMENT_CANCEL_URL: 'https://web.test/cancel',
  TERMS_VERSION: '1',
  PAYPAL_BASE_URL: 'https://paypal.test',
};

function build(optional: Record<string, unknown> = {}, missing?: string) {
  const values = { ...required, ...optional };
  if (missing) delete values[missing];
  const config = {
    get: (key: string) => values[key],
    getOrThrow: (key: string) => {
      if (values[key] === undefined) throw new Error(`missing ${key}`);
      return values[key];
    },
  } as unknown as ConfigService;
  return new AppConfig(config);
}

describe('AppConfig', () => {
  it('usa valores vacíos para las variables opcionales ausentes', () => {
    const config = build();
    expect(config.db.sslCa).toBe('');
    expect(config.storage.cloudinary).toEqual({
      cloudName: '',
      apiKey: '',
      apiSecret: '',
    });
    expect(config.monitoring.sentryDsn).toBe('');
    expect(config.payments.paypal.clientId).toBe('');
    expect(config.payments.paypal.clientSecret).toBe('');
  });

  it('toma los valores opcionales cuando están definidos', () => {
    const config = build({
      DB_SSL_CA: 'ca',
      CLOUDINARY_CLOUD_NAME: 'cloud',
      CLOUDINARY_API_KEY: 'key',
      CLOUDINARY_API_SECRET: 'secret',
      SENTRY_DSN: 'https://dsn',
      SENTRY_ENVIRONMENT: 'staging',
      PAYPAL_CLIENT_ID: 'id',
      PAYPAL_CLIENT_SECRET: 'pass',
    });
    expect(config.db.sslCa).toBe('ca');
    expect(config.storage.cloudinary.cloudName).toBe('cloud');
    expect(config.monitoring).toEqual({
      sentryDsn: 'https://dsn',
      sentryEnvironment: 'staging',
    });
    expect(config.payments.paypal.clientSecret).toBe('pass');
  });

  it('usa el entorno de ejecución como entorno de Sentry por defecto', () => {
    expect(build().monitoring.sentryEnvironment).toBe(Environment.DEVELOPMENT);
    expect(build({ SENTRY_ENVIRONMENT: '' }).monitoring.sentryEnvironment).toBe(
      Environment.DEVELOPMENT,
    );
  });

  it('permite como origen CORS solo la web pública sin barra final por defecto', () => {
    expect(build().security.corsOrigins).toEqual(['https://web.test']);
    expect(build({ CORS_ORIGINS: ' , ' }).security.corsOrigins).toEqual([
      'https://web.test',
    ]);
  });

  it('normaliza la lista explícita de orígenes CORS', () => {
    const config = build({
      CORS_ORIGINS: 'https://a.test/ , https://b.test//',
    });
    expect(config.security.corsOrigins).toEqual([
      'https://a.test',
      'https://b.test',
    ]);
  });

  it('marca producción según el entorno', () => {
    expect(build().isProduction).toBe(false);
    expect(build({ NODE_ENV: Environment.PRODUCTION }).isProduction).toBe(true);
  });

  it('falla si falta una variable obligatoria', () => {
    expect(() => build({}, 'JWT_SECRET')).toThrow('missing JWT_SECRET');
  });
});
