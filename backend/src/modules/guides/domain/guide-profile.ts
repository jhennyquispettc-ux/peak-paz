import type { ProviderAccount } from '../../../common/domain/references.js';
import { VerificationStatus } from '../../../common/enums/verification-status.enum.js';
import { missingDocumentTypes } from '../../verification/domain/verification-documents.js';
import {
  AvailabilityMode,
  GuideDocumentType,
  REQUIRED_GUIDE_DOCUMENTS,
} from './guides.enums.js';
import type { GuideCredentialType } from './guides.enums.js';

export interface GuideDocument {
  id: string;
  guideProfileId: string;
  type: GuideDocumentType;
  url: string;
  publicId: string;
  expiresAt: string | null;
  uploadedAt: Date;
}

export interface PublishedRouteReference {
  id: string;
  slug: string;
  nameEs: string;
  nameEn: string;
  isPublished: boolean;
}

export interface GuideRouteLink {
  id: string;
  guideProfileId: string;
  routeId: string;
  status: VerificationStatus;
  reviewedById: string | null;
  reviewedAt: Date | null;
}

export interface GuideRoute extends GuideRouteLink {
  route: PublishedRouteReference;
}

export interface GuideRouteRequest extends GuideRoute {
  guideProfile: GuideProfile & { user: ProviderAccount };
}

export interface GuideProfile {
  id: string;
  userId: string;
  nationalId: string;
  bioEs: string | null;
  bioEn: string | null;
  languages: string[];
  yearsExperience: number;
  credentialType: GuideCredentialType | null;
  availabilityMode: AvailabilityMode;
  verificationStatus: VerificationStatus;
  rejectionReason: string | null;
  verifiedById: string | null;
  verifiedAt: Date | null;
  firstApprovedAt: Date | null;
  ratingAverage: number;
  reviewsCount: number;
  hiddenUntil: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface GuideWithDocuments extends GuideProfile {
  user: ProviderAccount;
  documents: GuideDocument[];
}

export interface GuideProfileDetail extends GuideWithDocuments {
  routes: GuideRoute[];
}

export interface NewGuideProfile {
  userId: string;
  nationalId: string;
  languages: string[];
  yearsExperience: number;
  bioEs: string | null;
  bioEn: string | null;
  verificationStatus: VerificationStatus;
}

export interface GuideProfileChanges {
  nationalId?: string;
  bioEs?: string;
  bioEn?: string;
  languages?: string[];
  yearsExperience?: number;
}

export interface NewGuideDocument {
  guideProfileId: string;
  type: GuideDocumentType;
  expiresAt: string | null;
  url: string;
  publicId: string;
}

export function missingGuideDocuments(
  documents: GuideDocument[],
): GuideDocumentType[] {
  return missingDocumentTypes(REQUIRED_GUIDE_DOCUMENTS, documents);
}

export function changesIdentity(
  profile: GuideProfile,
  changes: GuideProfileChanges,
): boolean {
  return (
    changes.nationalId !== undefined &&
    changes.nationalId !== profile.nationalId
  );
}

export function canRequestRoutes(profile: GuideProfileDetail): boolean {
  return (
    Boolean(profile.user.emailVerifiedAt) &&
    profile.verificationStatus === VerificationStatus.APPROVED &&
    missingGuideDocuments(profile.documents).length === 0
  );
}

export function isVisibleAt(profile: GuideProfile, now: Date): boolean {
  return profile.hiddenUntil === null || profile.hiddenUntil <= now;
}
