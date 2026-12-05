import type { GuideCredentialType } from '../../guides/domain/guides.enums.js';
import type { ReviewSubject } from './document-review.js';
import { InterviewApprovalBlockedError } from './verification.errors.js';

export const INTERVIEW_MODALITIES = ['IN_PERSON', 'VIRTUAL'] as const;
export const INTERVIEW_RESULTS = ['PASSED', 'FAILED'] as const;

export type InterviewModality = (typeof INTERVIEW_MODALITIES)[number];
export type InterviewResult = (typeof INTERVIEW_RESULTS)[number];
export type InterviewStatus = 'SCHEDULED' | 'CANCELLED' | InterviewResult;

export interface ProviderInterview {
  id: string;
  subjectType: ReviewSubject;
  subjectId: string;
  scheduledAt: Date;
  modality: InterviewModality;
  location: string;
  status: InterviewStatus;
  notes: string | null;
  premisesVisited: boolean | null;
  scheduledById: string | null;
  recordedById: string | null;
  recordedAt: Date | null;
  createdAt: Date;
}

export interface NewInterview {
  subjectType: ReviewSubject;
  subjectId: string;
  scheduledAt: Date;
  modality: InterviewModality;
  location: string;
  scheduledById: string;
}

export interface InterviewSubject {
  subject: ReviewSubject;
  id: string;
  userId: string;
  previouslyApproved: boolean;
  credentialType: GuideCredentialType | null;
}

export interface InterviewView {
  id: string;
  scheduledAt: Date;
  modality: InterviewModality;
  location: string;
  status: InterviewStatus;
  notes: string | null;
  premisesVisited: boolean | null;
  recordedAt: Date | null;
}

export interface ApprovalState {
  canApprove: boolean;
  reason: string | null;
  message: string | null;
}

const BLOCKS: Record<string, string> = {
  INTERVIEW_REQUIRED: 'Registra una entrevista aprobada antes de aprobar.',
  INTERVIEW_PENDING: 'Hay una entrevista agendada sin resultado.',
  INTERVIEW_FAILED:
    'La última entrevista no fue satisfactoria. Agenda otra o rechaza la solicitud.',
  INTERVIEW_AFTER_ALERT:
    'El análisis de los documentos tiene alertas. Registra una nueva entrevista antes de aprobar.',
};

const APPROVED: ApprovalState = {
  canApprove: true,
  reason: null,
  message: null,
};

function blocked(reason: string): ApprovalState {
  return { canApprove: false, reason, message: BLOCKS[reason] };
}

export interface LatestDocumentReview {
  recommendation: string | null;
  createdAt: Date;
}

export function evaluateApproval(
  owner: Pick<InterviewSubject, 'previouslyApproved'>,
  history: ProviderInterview[],
  review: LatestDocumentReview | null,
): ApprovalState {
  if (history.some((item) => item.status === 'SCHEDULED')) {
    return blocked('INTERVIEW_PENDING');
  }
  const latest = history
    .filter((item) => item.status === 'PASSED' || item.status === 'FAILED')
    .sort(
      (a, b) => (b.recordedAt?.getTime() ?? 0) - (a.recordedAt?.getTime() ?? 0),
    )[0];
  if (latest?.status === 'FAILED') return blocked('INTERVIEW_FAILED');
  const hasAlert = Boolean(
    review?.recommendation && review.recommendation !== 'NO_ALERTS',
  );
  if (latest) {
    return hasAlert && review!.createdAt > latest.recordedAt!
      ? blocked('INTERVIEW_AFTER_ALERT')
      : APPROVED;
  }
  if (owner.previouslyApproved) {
    return hasAlert ? blocked('INTERVIEW_AFTER_ALERT') : APPROVED;
  }
  return blocked('INTERVIEW_REQUIRED');
}

export function assertCanApprove(state: ApprovalState): void {
  if (!state.canApprove) {
    throw new InterviewApprovalBlockedError(state.reason!, state.message!);
  }
}

export function isMeetingLink(value: string): boolean {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

export function toInterviewView(item: ProviderInterview): InterviewView {
  return {
    id: item.id,
    scheduledAt: item.scheduledAt,
    modality: item.modality,
    location: item.location,
    status: item.status,
    notes: item.notes,
    premisesVisited: item.premisesVisited,
    recordedAt: item.recordedAt,
  };
}
