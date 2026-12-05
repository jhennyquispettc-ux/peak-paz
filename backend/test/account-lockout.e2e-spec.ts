import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';
import { User } from './../src/modules/users/infrastructure/persistence/user.entity.js';
import { confirmTestEmail } from './helpers/confirm-email.js';
import { expectProblem } from './helpers/problem.js';

describe('Account lockout (e2e)', () => {
  let app: INestApplication<App>;
  let server: App;
  let dataSource: DataSource;
  const stamp = Date.now();
  const password = 'Trekking2026';
  const emails = {
    locked: `e2e.lock.${stamp}@example.com`,
    recovering: `e2e.lock.recover.${stamp}@example.com`,
  };

  const login = (email: string, pass: string) =>
    request(server).post('/api/auth/login').send({ email, password: pass });

  const state = (email: string) =>
    dataSource
      .getRepository(User)
      .createQueryBuilder('user')
      .addSelect(['user.failedLoginCount', 'user.lockedUntil'])
      .where('user.email = :email', { email })
      .getOneOrFail();

  async function register(email: string): Promise<void> {
    const response = await request(server)
      .post('/api/auth/register')
      .send({
        email,
        password,
        firstName: 'Ana',
        lastName: 'Lock',
        country: 'CH',
        language: 'en',
      })
      .expect(201);
    await confirmTestEmail(server, response.body);
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    configureApp(app, 'api');
    await app.init();
    server = app.getHttpServer();
    dataSource = app.get(DataSource);
    await register(emails.locked);
    await register(emails.recovering);
  });

  afterAll(async () => {
    await dataSource
      .getRepository(User)
      .delete([{ email: emails.locked }, { email: emails.recovering }]);
    await app.close();
  });

  it('locks the account on the fifth consecutive failure', async () => {
    for (let attempt = 1; attempt <= 4; attempt++) {
      const failed = await login(emails.locked, 'Wrong2026').expect(401);
      expectProblem(failed, 'invalid-credentials');
    }

    const fifth = await login(emails.locked, 'Wrong2026').expect(423);
    expectProblem(fifth, 'account-locked');
    const retryAfter = Number(fifth.headers['retry-after']);
    expect(retryAfter).toBeGreaterThan(14 * 60);
    expect(retryAfter).toBeLessThanOrEqual(15 * 60);

    const stored = await state(emails.locked);
    expect(stored.lockedUntil).not.toBeNull();
  });

  it('rejects even the right password while the lock lasts', async () => {
    const response = await login(emails.locked, password).expect(423);
    expectProblem(response, 'account-locked');
    expect(response.headers['retry-after']).toBeDefined();
  });

  it('accepts the right password once the lock expires and clears the counter', async () => {
    await dataSource
      .getRepository(User)
      .update(
        { email: emails.locked },
        { lockedUntil: new Date(Date.now() - 1000) },
      );

    await login(emails.locked, password).expect(200);

    const stored = await state(emails.locked);
    expect(stored.failedLoginCount).toBe(0);
    expect(stored.lockedUntil).toBeNull();
  });

  it('restarts the count after a successful login', async () => {
    for (let attempt = 1; attempt <= 3; attempt++) {
      await login(emails.recovering, 'Wrong2026').expect(401);
    }
    await login(emails.recovering, password).expect(200);
    expect((await state(emails.recovering)).failedLoginCount).toBe(0);

    for (let attempt = 1; attempt <= 4; attempt++) {
      await login(emails.recovering, 'Wrong2026').expect(401);
    }
    await login(emails.recovering, password).expect(200);
  });

  it('answers unknown emails with invalid credentials and never locks them', async () => {
    for (let attempt = 1; attempt <= 6; attempt++) {
      const response = await login(
        `ghost.${stamp}@example.com`,
        'Wrong2026',
      ).expect(401);
      expectProblem(response, 'invalid-credentials');
    }
  });
});
