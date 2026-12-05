import type { ProviderAccount } from '../../../common/domain/references.js';
import { VerificationStatus } from '../../../common/enums/verification-status.enum.js';
import { missingDocumentTypes } from '../../verification/domain/verification-documents.js';
import {
  AgencyDocumentType,
  REQUIRED_AGENCY_DOCUMENTS,
} from './agencies.enums.js';

export const AGENCY_LEGAL_FIELDS = ['legalName', 'taxId'] as const;

export interface AgencyDocument {
  id: string;
  agencyId: string;
  type: AgencyDocumentType;
  url: string;
  publicId: string;
  expiresAt: string | null;
  uploadedAt: Date;
}

export interface Agency {
  id: string;
  userId: string;
  legalName: string;
  taxId: string;
  operatorLicense: string | null;
  association: string | null;
  address: string;
  descriptionEs: string | null;
  descriptionEn: string | null;
  verificationStatus: VerificationStatus;
  rejectionReason: string | null;
  verifiedById: string | null;
  verifiedAt: Date | null;
  ratingAverage: number;
  hiddenUntil: Date | null;
  reviewsCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface AgencyDetail extends Agency {
  user: ProviderAccount;
  documents: AgencyDocument[];
}

export interface NewAgency {
  userId: string;
  legalName: string;
  taxId: string;
  address: string;
  descriptionEs: string | null;
  descriptionEn: string | null;
  verificationStatus: VerificationStatus;
}

export interface NewAgencyDocument {
  agencyId: string;
  type: AgencyDocumentType;
  expiresAt: string | null;
  url: string;
  publicId: string;
}

export interface AgencyChanges {
  legalName?: string;
  taxId?: string;
  address?: string;
  descriptionEs?: string;
  descriptionEn?: string;
}

export function changesLegalData(
  agency: Agency,
  changes: AgencyChanges,
): boolean {
  return AGENCY_LEGAL_FIELDS.some(
    (field) => changes[field] !== undefined && changes[field] !== agency[field],
  );
}

export function missingAgencyDocuments(
  documents: AgencyDocument[],
): AgencyDocumentType[] {
  return missingDocumentTypes(REQUIRED_AGENCY_DOCUMENTS, documents);
}

export function hasCurrentAgencyDocuments(
  documents: AgencyDocument[],
): boolean {
  return missingAgencyDocuments(documents).length === 0;
}
