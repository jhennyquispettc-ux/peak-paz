import type {
  AgencyReference,
  GuideReference,
  ProviderAccount,
  RouteReference,
  RouteRules,
  UserReference,
} from '../domain/references.js';
import type { Agency } from '../../modules/agencies/infrastructure/persistence/agency.entity.js';
import type { GuideProfile } from '../../modules/guides/infrastructure/persistence/guide-profile.entity.js';
import type { Route } from '../../modules/routes/entities/route.entity.js';
import type { User } from '../../modules/users/entities/user.entity.js';

export function mapRelation<S, T>(
  value: S | null | undefined,
  map: (source: S) => T,
): T | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  return map(value);
}

export function toUserReference(user: User): UserReference {
  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    phone: user.phone,
    country: user.country,
    language: user.language,
  };
}

export function toRouteReference(route: Route): RouteReference {
  return {
    id: route.id,
    slug: route.slug,
    nameEs: route.nameEs,
    nameEn: route.nameEn,
    difficulty: route.difficulty,
    days: route.days,
    startLatitude: route.startLatitude,
    startLongitude: route.startLongitude,
  };
}

export function toRouteRules(route: Route): RouteRules {
  return {
    id: route.id,
    nameEs: route.nameEs,
    days: route.days,
    isPublished: route.isPublished,
    startTimeFrom: route.startTimeFrom,
    startTimeTo: route.startTimeTo,
    privatePrice: route.privatePrice,
    privateMaxPeople: route.privateMaxPeople,
    groupMinPrice: route.groupMinPrice,
    groupMaxPeople: route.groupMaxPeople,
  };
}

export function toGuideReference(guide: GuideProfile): GuideReference {
  const reference: GuideReference = { id: guide.id, userId: guide.userId };
  if (guide.user) {
    reference.user = {
      firstName: guide.user.firstName,
      lastName: guide.user.lastName,
      phone: guide.user.phone,
    };
  }
  return reference;
}

export function toAgencyReference(agency: Agency): AgencyReference {
  const reference: AgencyReference = {
    id: agency.id,
    userId: agency.userId,
    legalName: agency.legalName,
    ratingAverage: agency.ratingAverage,
    hiddenUntil: agency.hiddenUntil,
  };
  if (agency.user) reference.user = { phone: agency.user.phone };
  return reference;
}

export function toProviderAccount(user: User): ProviderAccount {
  return {
    id: user.id,
    email: user.email,
    emailVerifiedAt: user.emailVerifiedAt ?? null,
    firstName: user.firstName,
    lastName: user.lastName,
    phone: user.phone,
    country: user.country,
    language: user.language,
    role: user.role,
    status: user.status,
    createdAt: user.createdAt,
  };
}
