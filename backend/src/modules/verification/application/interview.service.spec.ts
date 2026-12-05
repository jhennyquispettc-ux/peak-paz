import type { Clock } from '../../../common/application/ports/clock.port.js';
import type { Notifications } from '../../../common/application/ports/notifications.port.js';
import type {
  TransactionContext,
  UnitOfWork,
} from '../../../common/application/unit-of-work.js';
import type { ProviderInterview } from '../domain/interview.js';
import { InterviewService } from './interview.service.js';
import type { DocumentReviewRepository } from './ports/document-review.repository.js';
import type { InterviewRepository } from './ports/interview.repository.js';
import type { ProviderSubjects } from './ports/provider-subjects.port.js';

const tx = { marker: 'tx' } as unknown as TransactionContext;
const now = new Date('2026-06-01T12:00:00Z');

function scheduledInterview(): ProviderInterview {
  return {
    id: 'interview-1',
    subjectType: 'GUIDE',
    subjectId: 'guide-1',
    scheduledAt: now,
    modality: 'VIRTUAL',
    location: 'https://meet.example/abc',
    status: 'SCHEDULED',
    notes: null,
    premisesVisited: null,
    recordedById: null,
    recordedAt: null,
  } as unknown as ProviderInterview;
}

function build() {
  const unitOfWork = {
    run: vi.fn(async (work: (context: TransactionContext) => unknown) =>
      work(tx),
    ),
  };
  const records = {
    history: vi.fn(async () => []),
    findForUpdate: vi.fn(async () => scheduledInterview()),
    save: vi.fn(async (value) => value),
  };
  const documentReviews = { latest: vi.fn(async () => null) };
  const subjects = {
    findInterviewSubject: vi.fn(async () => ({
      subject: 'GUIDE',
      id: 'guide-1',
      userId: 'user-1',
      previouslyApproved: false,
      credentialType: 'LICENSED',
    })),
    setGuideCredentialType: vi.fn(async () => undefined),
  };
  const notifications = { notify: vi.fn(async () => undefined) };
  const service = new InterviewService(
    unitOfWork as unknown as UnitOfWork,
    { now: () => now } as Clock,
    records as unknown as InterviewRepository,
    documentReviews as unknown as DocumentReviewRepository,
    subjects as unknown as ProviderSubjects,
    notifications as unknown as Notifications,
  );
  return { service, records, documentReviews, subjects };
}

describe('InterviewService transaction context', () => {
  it('reads the interview owner with the transaction when recording', async () => {
    const { service, subjects } = build();
    await service.record(
      'interview-1',
      { result: 'FAILED', notes: 'No cumple' },
      'admin-1',
    );
    expect(subjects.findInterviewSubject).toHaveBeenCalledWith(
      'GUIDE',
      'guide-1',
      tx,
    );
  });

  it('reads the interview owner with the transaction when cancelling', async () => {
    const { service, subjects } = build();
    await service.cancel('interview-1', 'admin-1');
    expect(subjects.findInterviewSubject).toHaveBeenCalledWith(
      'GUIDE',
      'guide-1',
      tx,
    );
  });

  it('passes the transaction to every read of the approval check', async () => {
    const { service, records, documentReviews, subjects } = build();
    await expect(
      service.assertCanApprove('GUIDE', 'guide-1', tx),
    ).rejects.toThrow();
    expect(subjects.findInterviewSubject).toHaveBeenCalledWith(
      'GUIDE',
      'guide-1',
      tx,
    );
    expect(records.history).toHaveBeenCalledWith('GUIDE', 'guide-1', tx);
    expect(documentReviews.latest).toHaveBeenCalledWith('GUIDE', 'guide-1', tx);
  });
});
