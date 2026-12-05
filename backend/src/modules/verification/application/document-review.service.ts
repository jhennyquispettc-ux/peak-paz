import { Inject, Injectable } from '@nestjs/common';
import {
  APP_LOGGER,
  type AppLogger,
} from '../../../common/application/ports/app-logger.port.js';
import {
  FILE_STORAGE,
  type FileStorage,
  type OpenedFile,
} from '../../../common/application/ports/file-storage.port.js';
import {
  UNIT_OF_WORK,
  type UnitOfWork,
} from '../../../common/application/unit-of-work.js';
import {
  AgencyDocumentType,
  REQUIRED_AGENCY_DOCUMENTS,
} from '../../agencies/domain/agencies.enums.js';
import { REQUIRED_GUIDE_DOCUMENTS } from '../../guides/domain/guides.enums.js';
import {
  DOCUMENT_RECOMMENDATIONS,
  toDocumentReviewView,
  type DocumentFinding,
  type DocumentRecommendation,
  type DocumentReviewView,
  type RequestedDocument,
  type ReviewSubject,
} from '../domain/document-review.js';
import {
  readDocumentFileToken,
  signDocumentFile,
  UUID_PATTERN,
} from '../domain/document-file-token.js';
import { missingDocumentTypes } from '../domain/verification-documents.js';
import {
  DocumentsMissingForReviewError,
  FileNotFoundError,
  NotFoundError,
} from '../domain/verification.errors.js';
import {
  DOCUMENT_REVIEW_REPOSITORY,
  type DocumentReviewRepository,
} from './ports/document-review.repository.js';
import {
  OUTBOX_PUBLISHER,
  type OutboxPublisher,
} from './ports/outbox-publisher.port.js';
import {
  PROVIDER_SUBJECTS,
  type ProviderSubjects,
} from './ports/provider-subjects.port.js';
import {
  VERIFICATION_MESSAGING,
  type VerificationEvent,
  type VerificationMessaging,
} from './ports/verification-messaging.port.js';
import {
  VERIFICATION_SETTINGS,
  type VerificationSettings,
} from './ports/verification-settings.port.js';

@Injectable()
export class DocumentReviewService {
  constructor(
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(DOCUMENT_REVIEW_REPOSITORY)
    private readonly records: DocumentReviewRepository,
    @Inject(PROVIDER_SUBJECTS) private readonly subjects: ProviderSubjects,
    @Inject(VERIFICATION_MESSAGING)
    private readonly messaging: VerificationMessaging,
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
    @Inject(VERIFICATION_SETTINGS)
    private readonly settings: VerificationSettings,
    @Inject(OUTBOX_PUBLISHER) private readonly outbox: OutboxPublisher,
    @Inject(APP_LOGGER) private readonly logger: AppLogger,
  ) {}

  async requestAfterUpload(
    subject: ReviewSubject,
    subjectId: string,
  ): Promise<void> {
    try {
      await this.request(subject, subjectId);
    } catch (error) {
      this.logger.warn(
        `Document review not requested for ${subjectId}: ${(error as Error).message}`,
        DocumentReviewService.name,
      );
    }
  }

  async request(
    subject: ReviewSubject,
    subjectId: string,
  ): Promise<DocumentReviewView> {
    const requested = await this.documentsOf(subject, subjectId);
    const review = await this.unitOfWork.run(async (tx) => {
      const created = await this.records.create(
        subject,
        subjectId,
        requested,
        tx,
      );
      await this.outbox.add(tx, {
        topic: 'document.review',
        key: subjectId,
        payload: { reviewId: created.id },
      });
      return created;
    });
    this.outbox.notify();
    return toDocumentReviewView(review);
  }

  async latest(
    subject: ReviewSubject,
    subjectId: string,
  ): Promise<{ review: DocumentReviewView | null }> {
    const review = await this.records.latest(subject, subjectId);
    return { review: review ? toDocumentReviewView(review) : null };
  }

  async deliver(reviewId: string): Promise<void> {
    const review = await this.records.findById(reviewId);
    if (review?.status !== 'PENDING') return;
    const base = this.settings.documentBaseUrl;
    await this.messaging.requestDocumentReview({
      reviewId,
      documents: review.requested.map(({ id, type, expectedName }) => ({
        id,
        type,
        expectedName,
        url: new URL(
          `/api/internal/document-files/${signDocumentFile(this.settings.tokenSecret, reviewId, id)}`,
          base,
        ).toString(),
      })),
    });
  }

  async openFile(token: string): Promise<OpenedFile> {
    const claims = readDocumentFileToken(this.settings.tokenSecret, token);
    const review = claims && (await this.records.findById(claims.reviewId));
    if (
      !claims ||
      review?.status !== 'PENDING' ||
      !review.requested.some((document) => document.id === claims.documentId)
    ) {
      throw new FileNotFoundError();
    }
    const document = await this.subjects.findDocument(
      review.subjectType,
      review.subjectId,
      claims.documentId,
    );
    if (!document) throw new FileNotFoundError();
    return this.storage.open(document);
  }

  async onReviewed(event: VerificationEvent): Promise<void> {
    const { reviewId, recommendation, documents } = event.data;
    if (
      typeof reviewId !== 'string' ||
      !UUID_PATTERN.test(reviewId) ||
      !DOCUMENT_RECOMMENDATIONS.includes(
        recommendation as DocumentRecommendation,
      ) ||
      !Array.isArray(documents)
    ) {
      throw new Error('Invalid document review event');
    }
    const findings = (documents as DocumentFinding[]).map((item) => ({
      documentId: String(item.documentId),
      type: String(item.type),
      readable: Boolean(item.readable),
      confidence: Number(item.confidence),
      nameScore: item.nameScore === null ? null : Number(item.nameScore),
      alerts: Array.isArray(item.alerts) ? item.alerts.map(String) : [],
    }));
    await this.records.complete(
      reviewId,
      recommendation as DocumentRecommendation,
      findings,
    );
  }

  async onReviewFailed(event: VerificationEvent): Promise<void> {
    const { reviewId } = event.data;
    if (typeof reviewId === 'string' && UUID_PATTERN.test(reviewId)) {
      await this.records.fail(reviewId);
    }
  }

  private async documentsOf(
    subject: ReviewSubject,
    subjectId: string,
  ): Promise<RequestedDocument[]> {
    if (subject === 'GUIDE') {
      const profile = await this.subjects.findGuideForReview(subjectId);
      if (!profile) throw new NotFoundError();
      this.assertComplete(
        missingDocumentTypes(REQUIRED_GUIDE_DOCUMENTS, profile.documents),
      );
      const name = `${profile.user.firstName} ${profile.user.lastName}`;
      return profile.documents
        .filter((document) =>
          (REQUIRED_GUIDE_DOCUMENTS as readonly string[]).includes(
            document.type,
          ),
        )
        .map(({ id, type }) => ({ id, type, expectedName: name }));
    }
    const agency = await this.subjects.findAgencyForReview(subjectId);
    if (!agency) throw new NotFoundError();
    this.assertComplete(
      missingDocumentTypes(REQUIRED_AGENCY_DOCUMENTS, agency.documents),
    );
    const representative = `${agency.user.firstName} ${agency.user.lastName}`;
    return agency.documents
      .filter((document) =>
        (REQUIRED_AGENCY_DOCUMENTS as readonly string[]).includes(
          document.type,
        ),
      )
      .map(({ id, type }) => ({
        id,
        type,
        expectedName:
          type === AgencyDocumentType.REPRESENTATIVE_ID
            ? representative
            : agency.legalName,
      }));
  }

  private assertComplete(missing: string[]): void {
    if (missing.length) throw new DocumentsMissingForReviewError();
  }
}
