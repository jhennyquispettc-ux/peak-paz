import { Inject, Injectable } from '@nestjs/common';
import {
  FILE_STORAGE,
  type FileStorage,
  type OpenedFile,
} from '../../../common/application/ports/file-storage.port.js';
import type { TransactionContext } from '../../../common/application/unit-of-work.js';
import { VerificationStatus } from '../../../common/enums/verification-status.enum.js';
import type { UploadedFileData } from '../../../common/types/uploaded-file.js';
import { DocumentReviewService } from '../../verification/application/document-review.service.js';
import {
  missingDocumentTypes,
  prepareDocumentFile,
} from '../../verification/domain/verification-documents.js';
import {
  DocumentNotFoundError,
  DocumentsIncompleteError,
  ProfileLockedError,
  ReviewNotAvailableError,
} from '../../verification/domain/verification.errors.js';
import { AgencyNotFoundError } from '../domain/agencies.errors.js';
import {
  AgencyDocumentType,
  REQUIRED_AGENCY_DOCUMENTS,
} from '../domain/agencies.enums.js';
import {
  changesLegalData,
  type Agency,
  type AgencyChanges,
  type AgencyDetail,
  type AgencyDocument,
} from '../domain/agency.js';
import {
  AGENCY_DOCUMENT_REPOSITORY,
  type AgencyDocumentRepository,
} from './ports/agency-document.repository.js';
import {
  AGENCY_REPOSITORY,
  type AgencyRepository,
} from './ports/agency.repository.js';

export interface AgencyRegistration {
  legalName: string;
  taxId: string;
  address: string;
  descriptionEs?: string;
  descriptionEn?: string;
}

export interface AgencyDocumentUpload {
  type: AgencyDocumentType;
  expiresAt?: string;
}

@Injectable()
export class AgencyProfilesService {
  constructor(
    @Inject(AGENCY_REPOSITORY) private readonly agencies: AgencyRepository,
    @Inject(AGENCY_DOCUMENT_REPOSITORY)
    private readonly documents: AgencyDocumentRepository,
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
    private readonly documentReviews: DocumentReviewService,
  ) {}

  existsByTaxId(taxId: string): Promise<boolean> {
    return this.agencies.existsByTaxId(taxId);
  }

  createForUser(
    tx: TransactionContext,
    userId: string,
    registration: AgencyRegistration,
  ): Promise<Agency> {
    return this.agencies.insert(
      {
        userId,
        legalName: registration.legalName,
        taxId: registration.taxId,
        address: registration.address,
        descriptionEs: registration.descriptionEs ?? null,
        descriptionEn: registration.descriptionEn ?? null,
        verificationStatus: VerificationStatus.PENDING,
      },
      tx,
    );
  }

  getMine(userId: string): Promise<AgencyDetail> {
    return this.findMine(userId);
  }

  async updateMine(
    userId: string,
    changes: AgencyChanges,
  ): Promise<AgencyDetail> {
    const agency = await this.findMine(userId);
    if (
      changesLegalData(agency, changes) &&
      agency.verificationStatus === VerificationStatus.APPROVED
    ) {
      throw new ProfileLockedError();
    }
    await this.agencies.save({ ...agency, ...definedOnly(changes) });
    return this.findMine(userId);
  }

  async uploadDocument(
    userId: string,
    upload: AgencyDocumentUpload,
    file: UploadedFileData | undefined,
  ): Promise<AgencyDocument> {
    const prepared = prepareDocumentFile(file, upload.expiresAt);
    const agency = await this.findMine(userId);
    const previous = agency.documents.filter(
      (document) => document.type === upload.type,
    );

    const stored = await this.storage.save(`agencies/${agency.id}`, prepared);
    let saved: AgencyDocument;
    try {
      saved = await this.documents.insert({
        agencyId: agency.id,
        type: upload.type,
        expiresAt: upload.expiresAt ?? null,
        url: stored.url,
        publicId: stored.publicId,
      });
    } catch (error) {
      await this.storage.remove(stored);
      throw error;
    }

    for (const document of previous) {
      await this.documents.delete(document.id);
      await this.storage.remove(document);
    }
    const current = await this.findMine(userId);
    if (
      missingDocumentTypes<string>(REQUIRED_AGENCY_DOCUMENTS, current.documents)
        .length === 0
    ) {
      await this.documentReviews.requestAfterUpload('AGENCY', agency.id);
    }
    return saved;
  }

  async removeDocument(userId: string, documentId: string): Promise<void> {
    const document = await this.findMyDocument(userId, documentId);
    await this.documents.delete(document.id);
    await this.storage.remove(document);
  }

  async openDocument(userId: string, documentId: string): Promise<OpenedFile> {
    return this.storage.open(await this.findMyDocument(userId, documentId));
  }

  async requestReview(userId: string): Promise<AgencyDetail> {
    const agency = await this.findMine(userId);
    if (agency.verificationStatus !== VerificationStatus.REJECTED) {
      throw new ReviewNotAvailableError();
    }
    const missing = missingDocumentTypes<string>(
      REQUIRED_AGENCY_DOCUMENTS,
      agency.documents,
    );
    if (missing.length > 0) throw new DocumentsIncompleteError(missing);

    await this.agencies.save({
      ...agency,
      verificationStatus: VerificationStatus.PENDING,
      rejectionReason: null,
    });
    return this.findMine(userId);
  }

  private async findMine(userId: string): Promise<AgencyDetail> {
    const agency = await this.agencies.findByUserId(userId);
    if (!agency) throw new AgencyNotFoundError();
    return agency;
  }

  private async findMyDocument(
    userId: string,
    documentId: string,
  ): Promise<AgencyDocument> {
    const agency = await this.agencies.findPlainByUserId(userId);
    if (!agency) throw new AgencyNotFoundError();
    const document = await this.documents.findOwned(documentId, agency.id);
    if (!document) throw new DocumentNotFoundError();
    return document;
  }
}

function definedOnly<T extends object>(changes: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(changes).filter(([, value]) => value !== undefined),
  ) as Partial<T>;
}
