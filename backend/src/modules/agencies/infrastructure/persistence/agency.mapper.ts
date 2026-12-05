import { omit } from '../../../../common/infrastructure/omit.js';
import { toProviderAccount } from '../../../../common/infrastructure/reference-mappers.js';
import type {
  Agency,
  AgencyDetail,
  AgencyDocument,
} from '../../domain/agency.js';
import { AgencyDocument as AgencyDocumentOrm } from './agency-document.entity.js';
import { Agency as AgencyOrm } from './agency.entity.js';

export function toDomainAgencyDocument(orm: AgencyDocumentOrm): AgencyDocument {
  return omit(orm, ['agency']);
}

export function toDomainAgency(orm: AgencyOrm): Agency {
  return omit(orm, ['user', 'verifiedBy', 'documents']);
}

export function toDomainAgencyDetail(orm: AgencyOrm): AgencyDetail {
  return {
    ...toDomainAgency(orm),
    user: toProviderAccount(orm.user),
    documents: (orm.documents ?? []).map(toDomainAgencyDocument),
  };
}

export function toOrmAgency(agency: Agency): AgencyOrm {
  return Object.assign(
    new AgencyOrm(),
    omit(agency as AgencyDetail, [
      'user',
      'documents',
      'createdAt',
      'updatedAt',
    ]),
  );
}
