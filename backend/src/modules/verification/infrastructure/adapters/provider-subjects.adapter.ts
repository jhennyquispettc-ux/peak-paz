import { Inject, Injectable } from '@nestjs/common';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import { VerificationStatus } from '../../../../common/enums/verification-status.enum.js';
import {
  AGENCY_DOCUMENT_REPOSITORY,
  type AgencyDocumentRepository,
} from '../../../agencies/application/ports/agency-document.repository.js';
import {
  AGENCY_REPOSITORY,
  type AgencyRepository,
} from '../../../agencies/application/ports/agency.repository.js';
import {
  GUIDE_DOCUMENT_REPOSITORY,
  type GuideDocumentRepository,
} from '../../../guides/application/ports/guide-document.repository.js';
import {
  GUIDE_REPOSITORY,
  type GuideRepository,
} from '../../../guides/application/ports/guide.repository.js';
import type { GuideCredentialType } from '../../../guides/domain/guides.enums.js';
import type { ProviderSubjects } from '../../application/ports/provider-subjects.port.js';
import type {
  ReviewableAgency,
  ReviewableGuide,
  ReviewSubject,
  StoredDocument,
} from '../../domain/document-review.js';
import type { InterviewSubject } from '../../domain/interview.js';

@Injectable()
export class ProviderSubjectsAdapter implements ProviderSubjects {
  constructor(
    @Inject(GUIDE_REPOSITORY) private readonly guides: GuideRepository,
    @Inject(GUIDE_DOCUMENT_REPOSITORY)
    private readonly guideDocuments: GuideDocumentRepository,
    @Inject(AGENCY_REPOSITORY) private readonly agencies: AgencyRepository,
    @Inject(AGENCY_DOCUMENT_REPOSITORY)
    private readonly agencyDocuments: AgencyDocumentRepository,
  ) {}

  async findGuideForReview(id: string): Promise<ReviewableGuide | null> {
    const guide = await this.guides.findById(id);
    if (!guide) return null;
    return { id: guide.id, user: guide.user, documents: guide.documents };
  }

  async findAgencyForReview(id: string): Promise<ReviewableAgency | null> {
    const agency = await this.agencies.findById(id);
    if (!agency) return null;
    return {
      id: agency.id,
      legalName: agency.legalName,
      user: agency.user,
      documents: agency.documents,
    };
  }

  findDocument(
    subject: ReviewSubject,
    subjectId: string,
    documentId: string,
  ): Promise<StoredDocument | null> {
    return subject === 'GUIDE'
      ? this.guideDocuments.findOwned(documentId, subjectId)
      : this.agencyDocuments.findOwned(documentId, subjectId);
  }

  async findInterviewSubject(
    subject: ReviewSubject,
    id: string,
    tx?: TransactionContext,
  ): Promise<InterviewSubject | null> {
    if (subject === 'GUIDE') {
      const guide = await this.guides.findPlainById(id, tx);
      return guide && this.guideSubject(guide);
    }
    const agency = await this.agencies.findPlainById(id, tx);
    return agency && this.agencySubject(agency);
  }

  async findInterviewSubjectByUser(
    userId: string,
  ): Promise<InterviewSubject | null> {
    const guide = await this.guides.findPlainByUserId(userId);
    if (guide) return this.guideSubject(guide);
    const agency = await this.agencies.findPlainByUserId(userId);
    return agency && this.agencySubject(agency);
  }

  setGuideCredentialType(
    guideId: string,
    credentialType: GuideCredentialType,
    tx: TransactionContext,
  ): Promise<void> {
    return this.guides.setCredentialType(guideId, credentialType, tx);
  }

  private guideSubject(guide: {
    id: string;
    userId: string;
    firstApprovedAt: Date | null;
    credentialType: GuideCredentialType | null;
  }): InterviewSubject {
    return {
      subject: 'GUIDE',
      id: guide.id,
      userId: guide.userId,
      previouslyApproved: guide.firstApprovedAt !== null,
      credentialType: guide.credentialType,
    };
  }

  private agencySubject(agency: {
    id: string;
    userId: string;
    verificationStatus: VerificationStatus;
  }): InterviewSubject {
    return {
      subject: 'AGENCY',
      id: agency.id,
      userId: agency.userId,
      previouslyApproved:
        agency.verificationStatus === VerificationStatus.APPROVED,
      credentialType: null,
    };
  }
}
