import { hashToken } from '../domain/email-token.js';
import type {
  CredentialReview,
  EmailVerification,
  GuideCredentialSubject,
} from '../domain/account-verification.js';
import {
  GuideEmailNotVerifiedError,
  InvalidVerificationTokenError,
  NotFoundError,
  ReviewAlreadyDecidedError,
  VerificationRateLimitedError,
} from '../domain/verification.errors.js';
import { AccountVerificationService } from './account-verification.service.js';

const now = new Date('2026-06-01T12:00:00Z');
const later = new Date('2026-06-01T13:00:00Z');
const earlier = new Date('2026-06-01T11:00:00Z');
const tx = {} as never;

function record(overrides: Partial<EmailVerification> = {}): EmailVerification {
  return {
    userId: 'user-1',
    email: 'a@test.com',
    tokenHash: null,
    tokenNonce: 'nonce-1',
    tokenExpiresAt: later,
    nextResendAt: earlier,
    emailSentAt: null,
    emailFailedAt: null,
    createdAt: earlier,
    ...overrides,
  };
}

function user(overrides: Record<string, unknown> = {}) {
  return {
    id: 'user-1',
    email: 'a@test.com',
    role: 'TOURIST',
    firstName: 'Ana',
    language: 'es',
    emailVerifiedAt: null as Date | null,
    ...overrides,
  };
}

function review(overrides: Partial<CredentialReview> = {}): CredentialReview {
  return {
    id: 'review-1',
    userId: 'user-1',
    fingerprint: 'f',
    snapshot: {} as never,
    status: 'PENDING',
    reason: null,
    reviewerId: null,
    decidedAt: null,
    createdAt: earlier,
    ...overrides,
  };
}

const subject: GuideCredentialSubject = {
  userId: 'user-1',
  nationalId: '111',
  user: {
    firstName: ' Ana ',
    lastName: 'Pérez',
    emailVerifiedAt: new Date('2026-01-01T00:00:00Z'),
  },
  documents: [
    { id: 'b', type: 'NATIONAL_ID', expiresAt: null },
    { id: 'a', type: 'FIRST_AID', expiresAt: null },
  ],
};

function build(
  options: {
    record?: EmailVerification | null;
    user?: ReturnType<typeof user> | null;
    latestReview?: CredentialReview | null;
  } = {},
) {
  const current = options.record === undefined ? record() : options.record;
  const records = {
    find: vi.fn(async () => current),
    findForUpdate: vi.fn(async () => current),
    findByTokenForUpdate: vi.fn(async () => current),
    listReviews: vi.fn(async () => [review()]),
    latestReview: vi.fn(async () => options.latestReview ?? null),
    saveReview: vi.fn(async (value) => ({ id: 'saved', ...value })),
    save: vi.fn(async () => undefined),
    lockIdentity: vi.fn(async () => undefined),
    markDelivery: vi.fn(async () => undefined),
  };
  const users = {
    findById: vi.fn(async () =>
      options.user === undefined ? user() : options.user,
    ),
    markEmailVerified: vi.fn(async () => true),
  };
  const messaging = { sendEmail: vi.fn(async () => undefined) };
  const settings = {
    publicWebUrl: 'https://peakpaz.test',
    emailTokenMinutes: 30,
    emailResendSeconds: 60,
    tokenSecret: 'secreto',
  };
  const outbox = { add: vi.fn(async () => undefined), notify: vi.fn() };
  const service = new AccountVerificationService(
    { run: async (work) => work(tx) },
    { now: () => now },
    records as never,
    users as never,
    messaging as never,
    settings as never,
    outbox as never,
  );
  return { service, records, users, messaging, outbox };
}

describe('AccountVerificationService', () => {
  describe('enqueue', () => {
    it('ignora roles que no requieren verificación de correo', async () => {
      const { service, records } = build();
      await service.enqueue(tx, {
        id: 'u',
        email: 'x@test.com',
        role: 'ADMIN',
      });
      expect(records.save).not.toHaveBeenCalled();
    });

    it('emite un token y registra el evento en la bandeja de salida', async () => {
      const { service, records, outbox } = build();
      await service.enqueue(tx, {
        id: 'u',
        email: 'x@test.com',
        role: 'TOURIST',
      });
      const saved = (records.save as ReturnType<typeof vi.fn>).mock
        .calls[0][0] as EmailVerification;
      expect(saved.tokenExpiresAt).toEqual(
        new Date(now.getTime() + 30 * 60_000),
      );
      expect(saved.nextResendAt).toEqual(new Date(now.getTime() + 60_000));
      expect(outbox.add).toHaveBeenCalledWith(
        tx,
        expect.objectContaining({ topic: 'account.verification' }),
      );
    });
  });

  describe('deliver', () => {
    it.each([
      ['sin registro', { record: null }, 'nonce-1'],
      ['sin usuario', { user: null }, 'nonce-1'],
      [
        'correo ya verificado',
        { user: user({ emailVerifiedAt: now }) },
        'nonce-1',
      ],
      ['sin nonce', {}, undefined],
      ['nonce distinto', {}, 'otro'],
      [
        'sin vencimiento',
        { record: record({ tokenExpiresAt: null }) },
        'nonce-1',
      ],
      [
        'token vencido',
        { record: record({ tokenExpiresAt: earlier }) },
        'nonce-1',
      ],
    ])('no envía el correo %s', async (_name, options, nonce) => {
      const { service, messaging } = build(options);
      await service.deliver('user-1', nonce, 'delivery-1');
      expect(messaging.sendEmail).not.toHaveBeenCalled();
    });

    it('envía el correo con el enlace de verificación', async () => {
      const { service, messaging } = build();
      await service.deliver('user-1', 'nonce-1', 'delivery-1');
      const command = (messaging.sendEmail as ReturnType<typeof vi.fn>).mock
        .calls[0][0];
      expect(command.link).toMatch(
        /^https:\/\/peakpaz\.test\/verificar-correo#token=[0-9a-f]{64}$/,
      );
      expect(command.expiresInMinutes).toBe(30);
    });
  });

  describe('status', () => {
    it('falla con un rol no verificable o un usuario inexistente', async () => {
      await expect(
        build({ user: user({ role: 'ADMIN' }) }).service.status('user-1'),
      ).rejects.toBeInstanceOf(NotFoundError);
      await expect(
        build({ user: null }).service.status('user-1'),
      ).rejects.toBeInstanceOf(NotFoundError);
    });

    it('crea el caso faltante si el correo no está verificado', async () => {
      const { service, records, outbox } = build({ record: null });
      records.findForUpdate.mockResolvedValue(null);
      const state = await service.status('user-1');
      expect(records.lockIdentity).toHaveBeenCalled();
      expect(outbox.notify).toHaveBeenCalled();
      expect(state.nextResendAt).toEqual(now);
      expect(state.emailSentAt).toBeNull();
      expect(state.tokenExpiresAt).toBeNull();
    });

    it('no duplica el caso si otro proceso ya lo creó', async () => {
      const { service, records } = build({ record: null });
      records.find.mockResolvedValueOnce(null);
      records.findForUpdate.mockResolvedValueOnce(record());
      await service.status('user-1');
      expect(records.save).not.toHaveBeenCalled();
    });

    it('no crea casos para correos ya verificados', async () => {
      const { service, records } = build({
        user: user({ emailVerifiedAt: earlier }),
      });
      const state = await service.status('user-1');
      expect(records.lockIdentity).not.toHaveBeenCalled();
      expect(state.emailVerifiedAt).toEqual(earlier);
      expect(state.reviews).toHaveLength(1);
    });
  });

  describe('resend', () => {
    it('reemite el token cuando se cumplió la espera', async () => {
      const { service, records, outbox } = build();
      await service.resend('user-1');
      expect(records.save).toHaveBeenCalled();
      expect(outbox.notify).toHaveBeenCalled();
    });

    it('rechaza el reenvío antes de que termine la espera', async () => {
      const { service } = build({ record: record({ nextResendAt: later }) });
      await expect(service.resend('user-1')).rejects.toBeInstanceOf(
        VerificationRateLimitedError,
      );
    });

    it('falla si no existe el registro de verificación', async () => {
      const { service, records } = build();
      records.findForUpdate.mockResolvedValue(null);
      await expect(service.resend('user-1')).rejects.toBeInstanceOf(
        NotFoundError,
      );
    });

    it('no reemite si el correo ya está verificado', async () => {
      const { service, outbox } = build({
        user: user({ emailVerifiedAt: earlier }),
      });
      await service.resend('user-1');
      expect(outbox.notify).not.toHaveBeenCalled();
    });
  });

  describe('confirm', () => {
    it('marca el correo como verificado e invalida el token', async () => {
      const target = record({ tokenHash: hashToken('t') });
      const { service, records, users } = build({ record: target });
      expect(await service.confirm('t')).toEqual({ verified: true });
      expect(users.markEmailVerified).toHaveBeenCalled();
      expect(target.tokenHash).toBeNull();
      expect(target.tokenNonce).toBeNull();
      expect(records.save).toHaveBeenCalledWith(target, tx);
    });

    it.each([
      ['inexistente', { record: null }],
      ['sin vencimiento', { record: record({ tokenExpiresAt: null }) }],
      ['vencido', { record: record({ tokenExpiresAt: earlier }) }],
    ])('rechaza un token %s', async (_name, options) => {
      await expect(build(options).service.confirm('t')).rejects.toBeInstanceOf(
        InvalidVerificationTokenError,
      );
    });

    it('rechaza el token si el usuario ya no puede actualizarse', async () => {
      const { service, users } = build();
      users.markEmailVerified.mockResolvedValueOnce(false);
      await expect(service.confirm('t')).rejects.toBeInstanceOf(
        InvalidVerificationTokenError,
      );
    });
  });

  describe('credenciales del guía', () => {
    it('crea una revisión pendiente con una huella estable', async () => {
      const { service, records } = build();
      await service.submitGuide(subject, false, tx);
      const saved = (records.saveReview as ReturnType<typeof vi.fn>).mock
        .calls[0][0];
      expect(saved.status).toBe('PENDING');
      expect(saved.snapshot.firstName).toBe('Ana');
      expect(
        saved.snapshot.documents.map((d: { type: string }) => d.type),
      ).toEqual(['FIRST_AID', 'NATIONAL_ID']);
    });

    it('reutiliza la revisión si los datos no cambiaron', async () => {
      const first = build();
      await first.service.submitGuide(subject, false, tx);
      const fingerprint = (first.records.saveReview as ReturnType<typeof vi.fn>)
        .mock.calls[0][0].fingerprint;
      const existing = review({ fingerprint, status: 'REJECTED' });
      const { service, records } = build({ latestReview: existing });
      expect(await service.submitGuide(subject, false, tx)).toBe(existing);
      expect(records.saveReview).not.toHaveBeenCalled();
      await service.submitGuide(subject, true, tx);
      expect(records.saveReview).toHaveBeenCalledTimes(1);
    });

    it('no permite aprobar a un guía sin correo verificado', async () => {
      const { service } = build();
      await expect(
        service.decideGuide(
          { ...subject, user: { ...subject.user, emailVerifiedAt: null } },
          'APPROVED',
          'admin-1',
          undefined,
          tx,
        ),
      ).rejects.toBeInstanceOf(GuideEmailNotVerifiedError);
    });

    it('registra la decisión sobre una revisión pendiente', async () => {
      const { service, records } = build();
      await service.decideGuide(subject, 'REJECTED', 'admin-1', 'Falta', tx);
      const decided = (records.saveReview as ReturnType<typeof vi.fn>).mock
        .calls[1][0];
      expect(decided).toMatchObject({
        status: 'REJECTED',
        reason: 'Falta',
        reviewerId: 'admin-1',
        decidedAt: now,
      });
    });

    it('guarda motivo nulo si no se indica', async () => {
      const { service, records } = build();
      await service.decideGuide(subject, 'APPROVED', 'admin-1', undefined, tx);
      const decided = (records.saveReview as ReturnType<typeof vi.fn>).mock
        .calls[1][0];
      expect(decided.reason).toBeNull();
    });

    it('es idempotente con la misma decisión y rechaza una decisión distinta', async () => {
      const first = build();
      await first.service.submitGuide(subject, false, tx);
      const fingerprint = (first.records.saveReview as ReturnType<typeof vi.fn>)
        .mock.calls[0][0].fingerprint;
      const decided = review({
        fingerprint,
        status: 'APPROVED',
        reviewerId: 'admin-1',
        reason: null,
      });
      const { service } = build({ latestReview: decided });
      expect(
        await service.decideGuide(
          subject,
          'APPROVED',
          'admin-1',
          undefined,
          tx,
        ),
      ).toBe(decided);
      await expect(
        service.decideGuide(subject, 'REJECTED', 'admin-1', 'x', tx),
      ).rejects.toBeInstanceOf(ReviewAlreadyDecidedError);
      await expect(
        service.decideGuide(subject, 'APPROVED', 'admin-2', undefined, tx),
      ).rejects.toBeInstanceOf(ReviewAlreadyDecidedError);
    });
  });

  describe('estado de entrega', () => {
    it('registra el envío y el fallo del correo', async () => {
      const { service, records } = build();
      await service.recordEmailSent({ data: { userId: 'u', nonce: 'n' } });
      await service.recordEmailFailed({ data: { userId: 'u', nonce: 'n' } });
      expect(records.markDelivery).toHaveBeenNthCalledWith(1, 'u', 'n', {
        emailSentAt: now,
        emailFailedAt: null,
      });
      expect(records.markDelivery).toHaveBeenNthCalledWith(2, 'u', 'n', {
        emailFailedAt: now,
      });
    });

    it('ignora eventos con datos incompletos', async () => {
      const { service, records } = build();
      await service.recordEmailSent({ data: { userId: 'u' } });
      await service.recordEmailFailed({ data: { nonce: 1 } });
      expect(records.markDelivery).not.toHaveBeenCalled();
    });
  });
});
