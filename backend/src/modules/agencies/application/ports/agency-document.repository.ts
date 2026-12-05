import type { AgencyDocument, NewAgencyDocument } from '../../domain/agency.js';

export interface AgencyDocumentRepository {
  insert(data: NewAgencyDocument): Promise<AgencyDocument>;
  delete(id: string): Promise<void>;
  findOwned(id: string, agencyId: string): Promise<AgencyDocument | null>;
}

export const AGENCY_DOCUMENT_REPOSITORY = Symbol('AGENCY_DOCUMENT_REPOSITORY');
