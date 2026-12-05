import type { FileStorage } from '../../../common/application/ports/file-storage.port.js';
import type {
  TransactionContext,
  UnitOfWork,
} from '../../../common/application/unit-of-work.js';
import { VerificationStatus } from '../../../common/enums/verification-status.enum.js';
import type { AccountVerificationService } from '../../verification/application/account-verification.service.js';
import type { InterviewService } from '../../verification/application/interview.service.js';
import { REQUIRED_GUIDE_DOCUMENTS } from '../domain/guides.enums.js';
import { GuideVerificationService } from './guide-verification.service.js';
import type { GuideDocumentRepository } from './ports/guide-document.repository.js';
import type { GuideRouteRepository } from './ports/guide-route.repository.js';
import type { GuideRepository } from './ports/guide.repository.js';

const tx = { marker: 'tx' } as unknown as TransactionContext;
const now = new Date('2026-06-01T12:00:00Z');

function build() {
  const profile = {
    id: 'guide-1',
    firstApprovedAt: null,
    documents: REQUIRED_GUIDE_DOCUMENTS.map((type) => ({
      type,
      expiresAt: null,
    })),
  };
  const guides = {
    lockWithDocumentsById: vi.fn(async () => profile),
    findById: vi.fn(async () => profile),
    save: vi.fn(async (value) => value),
  };
  const accountVerification = { decideGuide: vi.fn(async () => undefined) };
  const interviews = { assertCanApprove: vi.fn(async () => undefined) };
  const unitOfWork = {
    run: vi.fn(async (work: (context: TransactionContext) => unknown) =>
      work(tx),
    ),
  };
  const service = new GuideVerificationService(
    unitOfWork as unknown as UnitOfWork,
    { now: () => now },
    guides as unknown as GuideRepository,
    {} as GuideDocumentRepository,
    {} as GuideRouteRepository,
    {} as FileStorage,
    accountVerification as unknown as AccountVerificationService,
    interviews as unknown as InterviewService,
  );
  return { service, interviews };
}

describe('GuideVerificationService decide', () => {
  it('checks interview approval inside the transaction', async () => {
    const { service, interviews } = build();
    await service
      .decide('guide-1', { status: VerificationStatus.APPROVED }, 'admin-1')
      .catch(() => undefined);
    expect(interviews.assertCanApprove).toHaveBeenCalledWith(
      'GUIDE',
      'guide-1',
      tx,
    );
  });
});
