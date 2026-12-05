import { VerificationStatus } from '../../../common/enums/verification-status.enum.js';
import { AgencyDocumentType } from './agencies.enums.js';
import {
  changesLegalData,
  hasCurrentAgencyDocuments,
  missingAgencyDocuments,
  type Agency,
  type AgencyDocument,
} from './agency.js';

const agency = {
  legalName: 'Andes Trekking',
  taxId: '1020304025',
  verificationStatus: VerificationStatus.APPROVED,
} as Agency;

function document(type: AgencyDocumentType, expiresAt: string | null) {
  return { type, expiresAt } as AgencyDocument;
}

describe('agency rules', () => {
  it('detects a change in the legal data', () => {
    expect(changesLegalData(agency, { legalName: 'Otro nombre' })).toBe(true);
    expect(changesLegalData(agency, { taxId: '999' })).toBe(true);
  });

  it('ignores unchanged legal data and free fields', () => {
    expect(changesLegalData(agency, { legalName: 'Andes Trekking' })).toBe(
      false,
    );
    expect(changesLegalData(agency, { address: 'Calle 1' })).toBe(false);
    expect(changesLegalData(agency, {})).toBe(false);
  });

  it('lists the required documents that are missing or expired', () => {
    const documents = [
      document(AgencyDocumentType.TAX_ID, null),
      document(AgencyDocumentType.COMMERCE_REGISTRATION, '2020-01-01'),
    ];
    expect(missingAgencyDocuments(documents)).toEqual([
      AgencyDocumentType.COMMERCE_REGISTRATION,
      AgencyDocumentType.MUNICIPAL_LICENSE,
      AgencyDocumentType.REPRESENTATIVE_ID,
    ]);
    expect(hasCurrentAgencyDocuments(documents)).toBe(false);
  });

  it('accepts a full and current document set', () => {
    const documents = Object.values(AgencyDocumentType).map((type) =>
      document(type, null),
    );
    expect(hasCurrentAgencyDocuments(documents)).toBe(true);
  });
});
