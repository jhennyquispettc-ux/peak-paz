import { Inject, Injectable } from '@nestjs/common';
import {
  FILE_STORAGE,
  type FileStorage,
  type OpenedFile,
} from '../../../common/application/ports/file-storage.port.js';
import {
  UNIT_OF_WORK,
  type TransactionContext,
  type UnitOfWork,
} from '../../../common/application/unit-of-work.js';
import { RouteNotFoundError } from '../../routes/domain/routes.errors.js';
import { VerificationStatus } from '../../../common/enums/verification-status.enum.js';
import type { UploadedFileData } from '../../../common/types/uploaded-file.js';
import { AccountVerificationService } from '../../verification/application/account-verification.service.js';
import { DocumentReviewService } from '../../verification/application/document-review.service.js';
import {
  missingDocumentTypes,
  prepareDocumentFile,
} from '../../verification/domain/verification-documents.js';
import {
  DocumentNotFoundError,
  DocumentsIncompleteError,
  EmailNotVerifiedForReviewError,
  ProfileLockedError,
  ProviderNotApprovedError,
  ReviewNotAvailableError,
} from '../../verification/domain/verification.errors.js';
import {
  canRequestRoutes,
  changesIdentity,
  missingGuideDocuments,
  type GuideDocument,
  type GuideProfile,
  type GuideProfileChanges,
  type GuideProfileDetail,
  type GuideRoute,
} from '../domain/guide-profile.js';
import {
  GuideNotFoundError,
  GuideRouteAlreadyRequestedError,
  GuideRouteNotFoundError,
} from '../domain/guides.errors.js';
import {
  GuideDocumentType,
  REQUIRED_GUIDE_DOCUMENTS,
  type GuideCredentialType,
} from '../domain/guides.enums.js';
import {
  GUIDE_DOCUMENT_REPOSITORY,
  type GuideDocumentRepository,
} from './ports/guide-document.repository.js';
import {
  GUIDE_ROUTE_CATALOG,
  type GuideRouteCatalog,
} from './ports/guide-route-catalog.port.js';
import {
  GUIDE_ROUTE_REPOSITORY,
  type GuideRouteRepository,
} from './ports/guide-route.repository.js';
import {
  GUIDE_REPOSITORY,
  type GuideRepository,
} from './ports/guide.repository.js';

export interface GuideRegistration {
  nationalId: string;
  languages: string[];
  yearsExperience: number;
  bioEs?: string;
  bioEn?: string;
}

export interface GuideDocumentUpload {
  type: GuideDocumentType;
  expiresAt?: string;
  credentialType?: GuideCredentialType;
}

export interface GuideAccessSummary {
  approved: boolean;
  everApproved: boolean;
  documentsCurrent: boolean;
}

@Injectable()
export class GuideProfilesService {
  constructor(
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(GUIDE_REPOSITORY) private readonly guides: GuideRepository,
    @Inject(GUIDE_DOCUMENT_REPOSITORY)
    private readonly documents: GuideDocumentRepository,
    @Inject(GUIDE_ROUTE_REPOSITORY)
    private readonly guideRoutes: GuideRouteRepository,
    @Inject(GUIDE_ROUTE_CATALOG) private readonly routes: GuideRouteCatalog,
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
    private readonly accountVerification: AccountVerificationService,
    private readonly documentReviews: DocumentReviewService,
  ) {}

  createForUser(
    tx: TransactionContext,
    userId: string,
    registration: GuideRegistration,
  ): Promise<GuideProfile> {
    return this.guides.insert(
      {
        userId,
        nationalId: registration.nationalId,
        languages: registration.languages,
        yearsExperience: registration.yearsExperience,
        bioEs: registration.bioEs ?? null,
        bioEn: registration.bioEn ?? null,
        verificationStatus: VerificationStatus.PENDING,
      },
      tx,
    );
  }

  async lockAndCheckApproved(
    userId: string,
    tx: TransactionContext,
  ): Promise<boolean> {
    const profile = await this.guides.lockByUserId(userId, tx);
    return profile?.verificationStatus === VerificationStatus.APPROVED;
  }

  async accessSummary(userId: string): Promise<GuideAccessSummary | null> {
    const profile = await this.guides.findWithDocumentsByUserId(userId);
    if (!profile) return null;
    return {
      approved: profile.verificationStatus === VerificationStatus.APPROVED,
      everApproved: Boolean(profile.firstApprovedAt),
      documentsCurrent: missingGuideDocuments(profile.documents).length === 0,
    };
  }

  getMine(userId: string): Promise<GuideProfileDetail> {
    return this.findMine(userId);
  }

  async updateMine(
    userId: string,
    changes: GuideProfileChanges,
  ): Promise<GuideProfileDetail> {
    await this.unitOfWork.run(async (tx) => {
      const profile = await this.guides.lockByUserId(userId, tx);
      if (!profile) throw new GuideNotFoundError();
      if (
        changesIdentity(profile, changes) &&
        profile.verificationStatus === VerificationStatus.APPROVED
      ) {
        throw new ProfileLockedError();
      }
      await this.guides.save({ ...profile, ...definedOnly(changes) }, tx);
    });
    return this.findMine(userId);
  }

  async uploadDocument(
    userId: string,
    upload: GuideDocumentUpload,
    file: UploadedFileData | undefined,
  ): Promise<GuideDocument> {
    const prepared = prepareDocumentFile(file, upload.expiresAt);
    const profile = await this.findMine(userId);
    let previous: GuideDocument[] = profile.documents.filter(
      (document) => document.type === upload.type,
    );

    const stored = await this.storage.save(`guides/${profile.id}`, prepared);
    let saved: GuideDocument;
    try {
      saved = await this.unitOfWork.run(async (tx) => {
        await this.guides.lockById(profile.id, tx);
        previous = await this.documents.findByType(profile.id, upload.type, tx);
        await this.documents.deleteByType(profile.id, upload.type, tx);
        await this.guides.resetApprovalIfApproved(profile.id, tx);
        if (
          upload.type === GuideDocumentType.GUIDE_CREDENTIAL &&
          upload.credentialType
        ) {
          await this.guides.setCredentialType(
            profile.id,
            upload.credentialType,
            tx,
          );
        }
        return this.documents.insert(
          {
            guideProfileId: profile.id,
            type: upload.type,
            expiresAt: upload.expiresAt ?? null,
            url: stored.url,
            publicId: stored.publicId,
          },
          tx,
        );
      });
    } catch (error) {
      await this.storage.remove(stored);
      throw error;
    }

    for (const document of previous) {
      await this.storage.remove(document);
    }
    const current = await this.findMine(userId);
    if (
      missingDocumentTypes<string>(REQUIRED_GUIDE_DOCUMENTS, current.documents)
        .length === 0
    ) {
      await this.documentReviews.requestAfterUpload('GUIDE', profile.id);
    }
    return saved;
  }

  async removeDocument(userId: string, documentId: string): Promise<void> {
    const document = await this.findMyDocument(userId, documentId);
    await this.unitOfWork.run(async (tx) => {
      await this.guides.lockById(document.guideProfileId, tx);
      await this.documents.deleteById(document.id, tx);
      await this.guides.resetApprovalIfApproved(document.guideProfileId, tx);
    });
    await this.storage.remove(document);
  }

  async openDocument(userId: string, documentId: string): Promise<OpenedFile> {
    return this.storage.open(await this.findMyDocument(userId, documentId));
  }

  async requestReview(userId: string): Promise<GuideProfileDetail> {
    await this.unitOfWork.run(async (tx) => {
      const profile = await this.guides.lockWithDocumentsByUserId(userId, tx);
      if (!profile) throw new GuideNotFoundError();
      if (profile.verificationStatus === VerificationStatus.APPROVED) {
        throw new ReviewNotAvailableError();
      }
      if (!profile.user.emailVerifiedAt) {
        throw new EmailNotVerifiedForReviewError();
      }
      const missing = missingGuideDocuments(profile.documents);
      if (missing.length) throw new DocumentsIncompleteError(missing);
      await this.accountVerification.submitGuide(
        profile,
        profile.verificationStatus === VerificationStatus.REJECTED,
        tx,
      );
      await this.guides.save(
        {
          ...profile,
          verificationStatus: VerificationStatus.PENDING,
          rejectionReason: null,
        },
        tx,
      );
    });
    return this.findMine(userId);
  }

  async requestRoute(userId: string, routeId: string): Promise<GuideRoute> {
    const profile = await this.findMine(userId);
    if (!canRequestRoutes(profile)) throw new ProviderNotApprovedError();
    const route = await this.routes.findById(routeId);
    if (!route?.isPublished) throw new RouteNotFoundError();
    const existing = await this.guideRoutes.find(profile.id, routeId);
    if (existing && existing.status !== VerificationStatus.REJECTED) {
      throw new GuideRouteAlreadyRequestedError();
    }
    const saved = await this.guideRoutes.save({
      id: existing?.id,
      guideProfileId: profile.id,
      routeId,
      status: VerificationStatus.PENDING,
      reviewedById: null,
      reviewedAt: null,
    });
    return { ...saved, route };
  }

  async withdrawRoute(userId: string, routeId: string): Promise<void> {
    const profile = await this.findMineWithoutRelations(userId);
    const removed = await this.guideRoutes.delete(profile.id, routeId);
    if (!removed) throw new GuideRouteNotFoundError();
  }

  private async findMine(userId: string): Promise<GuideProfileDetail> {
    const profile = await this.guides.findByUserId(userId);
    if (!profile) throw new GuideNotFoundError();
    return profile;
  }

  private async findMineWithoutRelations(
    userId: string,
  ): Promise<GuideProfile> {
    const profile = await this.guides.findPlainByUserId(userId);
    if (!profile) throw new GuideNotFoundError();
    return profile;
  }

  private async findMyDocument(
    userId: string,
    documentId: string,
  ): Promise<GuideDocument> {
    const profile = await this.findMineWithoutRelations(userId);
    const document = await this.documents.findOwned(documentId, profile.id);
    if (!document) throw new DocumentNotFoundError();
    return document;
  }
}

function definedOnly<T extends object>(changes: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(changes).filter(([, value]) => value !== undefined),
  ) as Partial<T>;
}
