import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { GuideCredentialType } from '../../../guides/domain/guides.enums.js';
import type {
  ReviewableAgency,
  ReviewableGuide,
  ReviewSubject,
  StoredDocument,
} from '../../domain/document-review.js';
import type { InterviewSubject } from '../../domain/interview.js';

export interface ProviderSubjects {
  findGuideForReview(id: string): Promise<ReviewableGuide | null>;
  findAgencyForReview(id: string): Promise<ReviewableAgency | null>;
  findDocument(
    subject: ReviewSubject,
    subjectId: string,
    documentId: string,
  ): Promise<StoredDocument | null>;
  findInterviewSubject(
    subject: ReviewSubject,
    id: string,
    tx?: TransactionContext,
  ): Promise<InterviewSubject | null>;
  findInterviewSubjectByUser(userId: string): Promise<InterviewSubject | null>;
  setGuideCredentialType(
    guideId: string,
    credentialType: GuideCredentialType,
    tx: TransactionContext,
  ): Promise<void>;
}

export const PROVIDER_SUBJECTS = Symbol('PROVIDER_SUBJECTS');
