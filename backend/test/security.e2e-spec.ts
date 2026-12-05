import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { expectProblem } from './helpers/problem.js';

describe('Rate limiting, headers and CORS (e2e)', () => {
  let app: INestApplication<App>;
  let server: App;

  beforeAll(async () => {
    process.env.RATE_LIMIT_ENABLED = 'true';
    const { AppModule } = await import('./../src/app.module.js');
    const { configureApp } = await import('./../src/app.setup.js');
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    configureApp(app, 'api');
    await app.init();
    server = app.getHttpServer();
  });

  afterAll(async () => {
    delete process.env.RATE_LIMIT_ENABLED;
    await app.close();
  });

  it('answers the sixth login in a minute with 429, Retry-After and a problem document', async () => {
    const attempt = () =>
      request(server)
        .post('/api/auth/login')
        .send({ email: 'nobody@example.com', password: 'Wrong2026' });

    for (let count = 1; count <= 5; count++) {
      await attempt().expect(401);
    }
    const limited = await attempt().expect(429);

    expectProblem(limited, 'too-many-requests');
    expect(Number(limited.headers['retry-after'])).toBeGreaterThan(0);
    expect(Number(limited.headers['retry-after'])).toBeLessThanOrEqual(60);
  });

  it('keeps the strict limit separate for other routes', async () => {
    await request(server).get('/api/routes').expect(200);
  });

  it('does not throttle the health check used by uptime monitors', async () => {
    for (let count = 1; count <= 110; count++) {
      await request(server).get('/api/health').expect(200);
    }
  });

  it('sends security headers', async () => {
    const response = await request(server).get('/api/health').expect(200);
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  it('allows the configured web origin and no other', async () => {
    const allowed = await request(server)
      .options('/api/auth/login')
      .set('Origin', 'http://localhost:5173')
      .set('Access-Control-Request-Method', 'POST')
      .expect(204);
    expect(allowed.headers['access-control-allow-origin']).toBe(
      'http://localhost:5173',
    );

    const denied = await request(server)
      .options('/api/auth/login')
      .set('Origin', 'https://evil.example')
      .set('Access-Control-Request-Method', 'POST');
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });
});
