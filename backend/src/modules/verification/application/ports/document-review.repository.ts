import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type {
  DocumentFinding,
  DocumentRecommendation,
  DocumentReview,
  RequestedDocument,
  ReviewSubject,
} from '../../domain/document-review.js';

export interface DocumentReviewRepository {
  findById(id: string): Promise<DocumentReview | null>;
  latest(
    subjectType: ReviewSubject,
    subjectId: string,
    tx?: TransactionContext,
  ): Promise<DocumentReview | null>;
  create(
    subjectType: ReviewSubject,
    subjectId: string,
    requested: RequestedDocument[],
    tx: TransactionContext,
  ): Promise<DocumentReview>;
  complete(
    id: string,
    recommendation: DocumentRecommendation,
    findings: DocumentFinding[],
  ): Promise<void>;
  fail(id: string): Promise<void>;
}

export const DOCUMENT_REVIEW_REPOSITORY = Symbol('DOCUMENT_REVIEW_REPOSITORY');
