import { UserRole, UserStatus } from '../../users/domain/users.enums.js';
import {
  DocumentsExpiredError,
  DocumentsInReviewError,
  EmailNotVerifiedError,
  GuideNotApprovedError,
  UserSuspendedError,
} from './auth.errors.js';
import {
  assertAccountActive,
  assertEmailVerified,
  assertGuideMayWork,
  needsGuideAccess,
  type AccessOptions,
  type AccessSubject,
} from './session-access.js';

const strict: AccessOptions = {
  allowUnverifiedEmail: false,
  requiresCurrentDocuments: false,
};

const subject = (overrides: Partial<AccessSubject> = {}): AccessSubject => ({
  role: UserRole.TOURIST,
  status: UserStatus.ACTIVE,
  emailVerifiedAt: new Date(),
  ...overrides,
});

describe('session access rules', () => {
  it('rejects a suspended account', () => {
    expect(() =>
      assertAccountActive(subject({ status: UserStatus.SUSPENDED })),
    ).toThrow(UserSuspendedError);
    expect(() => assertAccountActive(subject())).not.toThrow();
  });

  it('asks tourists and guides to verify the email', () => {
    for (const role of [UserRole.TOURIST, UserRole.GUIDE]) {
      expect(() =>
        assertEmailVerified(subject({ role, emailVerifiedAt: null }), strict),
      ).toThrow(EmailNotVerifiedError);
    }
  });

  it('does not ask agencies and admins to verify the email', () => {
    for (const role of [UserRole.AGENCY, UserRole.ADMIN]) {
      expect(() =>
        assertEmailVerified(subject({ role, emailVerifiedAt: null }), strict),
      ).not.toThrow();
    }
  });

  it('skips the email check on routes that allow unverified accounts', () => {
    expect(() =>
      assertEmailVerified(subject({ emailVerifiedAt: null }), {
        ...strict,
        allowUnverifiedEmail: true,
      }),
    ).not.toThrow();
  });

  it('checks guide approval only for guides on strict routes', () => {
    const guide = subject({ role: UserRole.GUIDE });
    expect(needsGuideAccess(guide, strict)).toBe(true);
    expect(
      needsGuideAccess(guide, { ...strict, allowUnverifiedEmail: true }),
    ).toBe(false);
    expect(needsGuideAccess(subject(), strict)).toBe(false);
  });

  it('rejects a guide without a profile or without any approval', () => {
    expect(() => assertGuideMayWork(null, strict)).toThrow(
      GuideNotApprovedError,
    );
    expect(() =>
      assertGuideMayWork(
        { approved: false, everApproved: false, documentsCurrent: true },
        strict,
      ),
    ).toThrow(GuideNotApprovedError);
  });

  it('lets a guide under review use routes that do not need current documents', () => {
    expect(() =>
      assertGuideMayWork(
        { approved: false, everApproved: true, documentsCurrent: true },
        strict,
      ),
    ).not.toThrow();
  });

  it('blocks a guide under review on routes that need current documents', () => {
    expect(() =>
      assertGuideMayWork(
        { approved: false, everApproved: true, documentsCurrent: true },
        { ...strict, requiresCurrentDocuments: true },
      ),
    ).toThrow(DocumentsInReviewError);
  });

  it('blocks an approved guide with expired documents on routes that need them', () => {
    const options = { ...strict, requiresCurrentDocuments: true };
    expect(() =>
      assertGuideMayWork(
        { approved: true, everApproved: true, documentsCurrent: false },
        options,
      ),
    ).toThrow(DocumentsExpiredError);
    expect(() =>
      assertGuideMayWork(
        { approved: true, everApproved: true, documentsCurrent: true },
        options,
      ),
    ).not.toThrow();
  });
});
