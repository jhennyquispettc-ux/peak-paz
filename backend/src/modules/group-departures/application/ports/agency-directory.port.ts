export interface PublishingEligibility {
  agencyId: string;
  approved: boolean;
  documentsCurrent: boolean;
}

export interface AgencyDirectory {
  findIdByUserId(userId: string): Promise<string | null>;
  findPublishingEligibility(
    userId: string,
  ): Promise<PublishingEligibility | null>;
}

export const AGENCY_DIRECTORY = Symbol('AGENCY_DIRECTORY');
