import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { ReviewSubject } from '../../domain/document-review.js';
import type {
  NewInterview,
  ProviderInterview,
} from '../../domain/interview.js';

export interface InterviewRepository {
  history(
    subjectType: ReviewSubject,
    subjectId: string,
    tx?: TransactionContext,
  ): Promise<ProviderInterview[]>;
  findForUpdate(
    id: string,
    tx: TransactionContext,
  ): Promise<ProviderInterview | null>;
  create(
    data: NewInterview,
    tx: TransactionContext,
  ): Promise<ProviderInterview>;
  save(
    interview: ProviderInterview,
    tx: TransactionContext,
  ): Promise<ProviderInterview>;
}

export const INTERVIEW_REPOSITORY = Symbol('INTERVIEW_REPOSITORY');
