import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { expectProblem } from './helpers/problem.js';

describe('Rate limit buckets shared per ip (e2e)', () => {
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

  it('counts different general endpoints in the same bucket of 100 per minute', async () => {
    const missingRoute = '/api/routes/00000000-0000-4000-8000-000000000000';
    for (let count = 1; count <= 50; count++) {
      await request(server).get('/api/routes').expect(200);
      await request(server).get(missingRoute).expect(404);
    }
    const limited = await request(server).get('/api/routes').expect(429);

    expectProblem(limited, 'too-many-requests');
    expect(Number(limited.headers['retry-after'])).toBeGreaterThan(0);
    expect(limited.body.detail).toMatch(
      /^Realizaste demasiadas solicitudes\. Intenta nuevamente en \d+ segundos\.$/,
    );
    expect(limited.body.detail).not.toContain('Exception');
  });

  it('counts different auth endpoints in the same bucket of 5 per minute', async () => {
    const credentials = { email: 'nobody@example.com', password: 'Wrong2026' };
    await request(server).post('/api/auth/login').send(credentials).expect(401);
    await request(server).post('/api/auth/login').send(credentials).expect(401);
    await request(server).post('/api/auth/register').send({}).expect(400);
    await request(server).post('/api/auth/register/guide').send({}).expect(400);
    await request(server)
      .post('/api/auth/register/agency')
      .send({})
      .expect(400);

    const limited = await request(server)
      .post('/api/auth/login')
      .send(credentials)
      .expect(429);
    expectProblem(limited, 'too-many-requests');
    await request(server).post('/api/auth/register').send({}).expect(429);
  });
});
