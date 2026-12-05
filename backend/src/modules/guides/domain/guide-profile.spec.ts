import { VerificationStatus } from '../../../common/enums/verification-status.enum.js';
import {
  canRequestRoutes,
  changesIdentity,
  isVisibleAt,
  missingGuideDocuments,
  type GuideDocument,
  type GuideProfile,
  type GuideProfileDetail,
} from './guide-profile.js';
import { GuideDocumentType } from './guides.enums.js';

const allDocuments = Object.values(GuideDocumentType).map(
  (type) => ({ type, expiresAt: null }) as GuideDocument,
);

function detail(overrides: Partial<GuideProfileDetail>): GuideProfileDetail {
  return {
    verificationStatus: VerificationStatus.APPROVED,
    user: { emailVerifiedAt: new Date() },
    documents: allDocuments,
    ...overrides,
  } as GuideProfileDetail;
}

describe('guide profile rules', () => {
  it('lists the missing documents', () => {
    expect(missingGuideDocuments(allDocuments.slice(1))).toEqual([
      GuideDocumentType.NATIONAL_ID,
    ]);
  });

  it('only flags a national id change as identity change', () => {
    const profile = { nationalId: '123' } as GuideProfile;
    expect(changesIdentity(profile, { nationalId: '456' })).toBe(true);
    expect(changesIdentity(profile, { nationalId: '123' })).toBe(false);
    expect(changesIdentity(profile, { bioEs: 'texto' })).toBe(false);
  });

  it('requires an approved profile, a verified email and current documents to request routes', () => {
    expect(canRequestRoutes(detail({}))).toBe(true);
    expect(
      canRequestRoutes(
        detail({ verificationStatus: VerificationStatus.PENDING }),
      ),
    ).toBe(false);
    expect(
      canRequestRoutes(detail({ user: { emailVerifiedAt: null } as never })),
    ).toBe(false);
    expect(canRequestRoutes(detail({ documents: allDocuments.slice(1) }))).toBe(
      false,
    );
  });

  it('hides a guide until the sanction ends', () => {
    const now = new Date('2026-12-01T00:00:00Z');
    expect(isVisibleAt({ hiddenUntil: null } as GuideProfile, now)).toBe(true);
    expect(
      isVisibleAt({ hiddenUntil: new Date('2026-12-02') } as GuideProfile, now),
    ).toBe(false);
    expect(
      isVisibleAt({ hiddenUntil: new Date('2026-11-30') } as GuideProfile, now),
    ).toBe(true);
  });
});
