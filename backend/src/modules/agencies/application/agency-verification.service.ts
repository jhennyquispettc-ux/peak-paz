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
import type { Page } from '../../../common/domain/page.js';
import { VerificationStatus } from '../../../common/enums/verification-status.enum.js';
import { InterviewService } from '../../verification/application/interview.service.js';
import { missingDocumentTypes } from '../../verification/domain/verification-documents.js';
import {
  DocumentNotFoundError,
  DocumentsIncompleteError,
} from '../../verification/domain/verification.errors.js';
import { AgencyNotFoundError } from '../domain/agencies.errors.js';
import { REQUIRED_AGENCY_DOCUMENTS } from '../domain/agencies.enums.js';
import type { AgencyDetail } from '../domain/agency.js';
import {
  AGENCY_DOCUMENT_REPOSITORY,
  type AgencyDocumentRepository,
} from './ports/agency-document.repository.js';
import {
  AGENCY_REPOSITORY,
  type AgencyPageFilters,
  type AgencyRepository,
} from './ports/agency.repository.js';

export interface AgencyDecision {
  status: VerificationStatus.APPROVED | VerificationStatus.REJECTED;
  rejectionReason?: string;
}

@Injectable()
export class AgencyVerificationService {
  constructor(
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(AGENCY_REPOSITORY) private readonly agencies: AgencyRepository,
    @Inject(AGENCY_DOCUMENT_REPOSITORY)
    private readonly documents: AgencyDocumentRepository,
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
    private readonly interviews: InterviewService,
  ) {}

  list(filters: AgencyPageFilters): Promise<Page<AgencyDetail>> {
    return this.agencies.findPage(filters);
  }

  getById(id: string): Promise<AgencyDetail> {
    return this.findOrFail(id);
  }

  async decide(
    id: string,
    decision: AgencyDecision,
    adminId: string,
  ): Promise<AgencyDetail> {
    const agency = await this.findOrFail(id);
    if (decision.status === VerificationStatus.APPROVED) {
      const missing = missingDocumentTypes<string>(
        REQUIRED_AGENCY_DOCUMENTS,
        agency.documents,
      );
      if (missing.length > 0) throw new DocumentsIncompleteError(missing);
      await this.interviews.assertCanApprove('AGENCY', id);
    }

    await this.agencies.save({
      ...agency,
      verificationStatus: decision.status,
      rejectionReason:
        decision.status === VerificationStatus.REJECTED
          ? (decision.rejectionReason ?? null)
          : null,
      verifiedById: adminId,
      verifiedAt: this.clock.now(),
    });
    return this.findOrFail(id);
  }

  async openDocument(id: string, documentId: string): Promise<OpenedFile> {
    const document = await this.documents.findOwned(documentId, id);
    if (!document) throw new DocumentNotFoundError();
    return this.storage.open(document);
  }

  private async findOrFail(id: string): Promise<AgencyDetail> {
    const agency = await this.agencies.findById(id);
    if (!agency) throw new AgencyNotFoundError();
    return agency;
  }
}
