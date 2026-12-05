import { Inject, Injectable } from '@nestjs/common';
import {
  CLOCK,
  type Clock,
} from '../../../common/application/ports/clock.port.js';
import {
  FILE_STORAGE,
  type FileStorage,
  type OpenedFile,
} from '../../../common/application/ports/file-storage.port.js';
import {
  UNIT_OF_WORK,
  type UnitOfWork,
} from '../../../common/application/unit-of-work.js';
import type { Page } from '../../../common/domain/page.js';
import { VerificationStatus } from '../../../common/enums/verification-status.enum.js';
import { AccountVerificationService } from '../../verification/application/account-verification.service.js';
import { InterviewService } from '../../verification/application/interview.service.js';
import {
  DocumentNotFoundError,
  DocumentsIncompleteError,
  ProviderNotApprovedError,
} from '../../verification/domain/verification.errors.js';
import {
  missingGuideDocuments,
  type GuideProfileDetail,
  type GuideRouteRequest,
  type GuideWithDocuments,
} from '../domain/guide-profile.js';
import {
  GuideNotFoundError,
  GuideRouteNotFoundError,
} from '../domain/guides.errors.js';
import {
  GUIDE_DOCUMENT_REPOSITORY,
  type GuideDocumentRepository,
} from './ports/guide-document.repository.js';
import {
  GUIDE_ROUTE_REPOSITORY,
  type GuideRouteRepository,
  type GuideRouteRequestFilters,
} from './ports/guide-route.repository.js';
import {
  GUIDE_REPOSITORY,
  type GuidePageFilters,
  type GuideRepository,
} from './ports/guide.repository.js';

export interface GuideDecision {
  status: VerificationStatus.APPROVED | VerificationStatus.REJECTED;
  rejectionReason?: string;
}

@Injectable()
export class GuideVerificationService {
  constructor(
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(GUIDE_REPOSITORY) private readonly guides: GuideRepository,
    @Inject(GUIDE_DOCUMENT_REPOSITORY)
    private readonly documents: GuideDocumentRepository,
    @Inject(GUIDE_ROUTE_REPOSITORY)
    private readonly guideRoutes: GuideRouteRepository,
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
    private readonly accountVerification: AccountVerificationService,
    private readonly interviews: InterviewService,
  ) {}

  list(filters: GuidePageFilters): Promise<Page<GuideWithDocuments>> {
    return this.guides.findPage(filters);
  }

  getById(id: string): Promise<GuideProfileDetail> {
    return this.findOrFail(id);
  }

  async decide(
    id: string,
    decision: GuideDecision,
    adminId: string,
  ): Promise<GuideProfileDetail> {
    await this.unitOfWork.run(async (tx) => {
      const profile = await this.guides.lockWithDocumentsById(id, tx);
      if (!profile) throw new GuideNotFoundError();
      if (decision.status === VerificationStatus.APPROVED) {
        const missing = missingGuideDocuments(profile.documents);
        if (missing.length) throw new DocumentsIncompleteError(missing);
      }
      await this.accountVerification.decideGuide(
        profile,
        decision.status,
        adminId,
        decision.rejectionReason,
        tx,
      );
      if (decision.status === VerificationStatus.APPROVED) {
        await this.interviews.assertCanApprove('GUIDE', id, tx);
      }
      const verifiedAt = this.clock.now();
      await this.guides.save(
        {
          ...profile,
          verificationStatus: decision.status,
          rejectionReason:
            decision.status === VerificationStatus.REJECTED
              ? (decision.rejectionReason ?? null)
              : null,
          verifiedById: adminId,
          verifiedAt,
          firstApprovedAt:
            decision.status === VerificationStatus.APPROVED
              ? (profile.firstApprovedAt ?? verifiedAt)
              : profile.firstApprovedAt,
        },
        tx,
      );
    });
    return this.getById(id);
  }

  async openDocument(id: string, documentId: string): Promise<OpenedFile> {
    const document = await this.documents.findOwned(documentId, id);
    if (!document) throw new DocumentNotFoundError();
    return this.storage.open(document);
  }

  listRouteRequests(
    filters: GuideRouteRequestFilters,
  ): Promise<Page<GuideRouteRequest>> {
    return this.guideRoutes.findRequestPage(filters);
  }

  async decideRoute(
    id: string,
    status: VerificationStatus.APPROVED | VerificationStatus.REJECTED,
    adminId: string,
  ): Promise<GuideRouteRequest> {
    const request = await this.guideRoutes.findRequestById(id);
    if (!request) throw new GuideRouteNotFoundError();
    if (
      status === VerificationStatus.APPROVED &&
      request.guideProfile.verificationStatus !== VerificationStatus.APPROVED
    ) {
      throw new ProviderNotApprovedError();
    }
    const decided = {
      ...request,
      status,
      reviewedById: adminId,
      reviewedAt: this.clock.now(),
    };
    await this.guideRoutes.saveDecision(decided);
    return decided;
  }

  private async findOrFail(id: string): Promise<GuideProfileDetail> {
    const profile = await this.guides.findById(id);
    if (!profile) throw new GuideNotFoundError();
    return profile;
  }
}
