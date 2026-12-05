export type ReviewSubject = 'GUIDE' | 'AGENCY';
export type DocumentReviewStatus = 'PENDING' | 'COMPLETED' | 'FAILED';
export type DocumentRecommendation =
  'NO_ALERTS' | 'HAS_ALERTS' | 'MANUAL_REVIEW';

export const DOCUMENT_RECOMMENDATIONS: DocumentRecommendation[] = [
  'NO_ALERTS',
  'HAS_ALERTS',
  'MANUAL_REVIEW',
];

export interface RequestedDocument {
  id: string;
  type: string;
  expectedName: string;
}

export interface DocumentFinding {
  documentId: string;
  type: string;
  readable: boolean;
  confidence: number;
  nameScore: number | null;
  alerts: string[];
}

export interface DocumentReview {
  id: string;
  subjectType: ReviewSubject;
  subjectId: string;
  status: DocumentReviewStatus;
  recommendation: DocumentRecommendation | null;
  requested: RequestedDocument[];
  findings: DocumentFinding[] | null;
  createdAt: Date;
  completedAt: Date | null;
}

export interface DocumentReviewView {
  id: string;
  status: DocumentReviewStatus;
  recommendation: DocumentRecommendation | null;
  documents: DocumentFinding[];
  createdAt: Date;
  completedAt: Date | null;
}

export interface ReviewableDocument {
  id: string;
  type: string;
  expiresAt: string | null;
}

export interface ReviewableGuide {
  id: string;
  user: { firstName: string; lastName: string };
  documents: ReviewableDocument[];
}

export interface ReviewableAgency {
  id: string;
  legalName: string;
  user: { firstName: string; lastName: string };
  documents: ReviewableDocument[];
}

export interface StoredDocument {
  url: string;
  publicId: string;
}

export function toDocumentReviewView(
  review: DocumentReview,
): DocumentReviewView {
  return {
    id: review.id,
    status: review.status,
    recommendation: review.recommendation,
    documents: review.findings ?? [],
    createdAt: review.createdAt,
    completedAt: review.completedAt,
  };
}
