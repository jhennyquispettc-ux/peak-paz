import { omit } from '../../../../common/infrastructure/omit.js';
import { toProviderAccount } from '../../../../common/infrastructure/reference-mappers.js';
import type {
  GuideDocument,
  GuideProfile,
  GuideProfileDetail,
  GuideRoute,
  GuideRouteLink,
  GuideRouteRequest,
  GuideWithDocuments,
  PublishedRouteReference,
} from '../../domain/guide-profile.js';
import type {
  AvailableDate,
  Commitment,
  WeeklySlot,
} from '../../domain/guide-schedule.js';
import { GuideAvailability as GuideAvailabilityOrm } from './guide-availability.entity.js';
import { GuideAvailableDate as GuideAvailableDateOrm } from './guide-available-date.entity.js';
import { GuideCommitment as GuideCommitmentOrm } from './guide-commitment.entity.js';
import { GuideDocument as GuideDocumentOrm } from './guide-document.entity.js';
import { GuideProfile as GuideProfileOrm } from './guide-profile.entity.js';
import { GuideRoute as GuideRouteOrm } from './guide-route.entity.js';
import type { Route } from '../../../routes/entities/route.entity.js';

export function toDomainGuide(orm: GuideProfileOrm): GuideProfile {
  return omit(orm, [
    'user',
    'verifiedBy',
    'documents',
    'routes',
    'availabilities',
    'availableDates',
    'commitments',
  ]);
}

export function toDomainGuideDocument(orm: GuideDocumentOrm): GuideDocument {
  return omit(orm, ['guideProfile']);
}

export function toPublishedRoute(route: Route): PublishedRouteReference {
  return {
    id: route.id,
    slug: route.slug,
    nameEs: route.nameEs,
    nameEn: route.nameEn,
    isPublished: route.isPublished,
  };
}

export function toDomainGuideLink(orm: GuideRouteOrm): GuideRouteLink {
  return omit(orm, ['guideProfile', 'route', 'reviewedBy']);
}

export function toDomainGuideRoute(orm: GuideRouteOrm): GuideRoute {
  return { ...toDomainGuideLink(orm), route: toPublishedRoute(orm.route) };
}

export function toDomainGuideWithDocuments(
  orm: GuideProfileOrm,
): GuideWithDocuments {
  return {
    ...toDomainGuide(orm),
    user: toProviderAccount(orm.user),
    documents: (orm.documents ?? []).map(toDomainGuideDocument),
  };
}

export function toDomainGuideDetail(orm: GuideProfileOrm): GuideProfileDetail {
  return {
    ...toDomainGuideWithDocuments(orm),
    routes: (orm.routes ?? []).map(toDomainGuideRoute),
  };
}

export function toDomainGuideRouteRequest(
  orm: GuideRouteOrm,
): GuideRouteRequest {
  return {
    ...toDomainGuideRoute(orm),
    guideProfile: {
      ...toDomainGuide(orm.guideProfile),
      user: toProviderAccount(orm.guideProfile.user),
    },
  };
}

export function toOrmGuide(profile: GuideProfile): GuideProfileOrm {
  return Object.assign(
    new GuideProfileOrm(),
    omit(profile as GuideProfileDetail, [
      'user',
      'documents',
      'routes',
      'createdAt',
      'updatedAt',
    ]),
  );
}

export function toDomainSlot(orm: GuideAvailabilityOrm): WeeklySlot {
  return omit(orm, ['guideProfile']);
}

export function toDomainAvailableDate(
  orm: GuideAvailableDateOrm,
): AvailableDate {
  return omit(orm, ['guideProfile']);
}

export function toDomainCommitment(orm: GuideCommitmentOrm): Commitment {
  return omit(orm, ['guideProfile']);
}
