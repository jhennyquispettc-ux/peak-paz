export type Locale = 'es' | 'en';

export interface UserReference {
  id?: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  country: string | null;
  language: Locale;
}

export interface ProviderUserReference {
  firstName: string;
  lastName: string;
  phone: string | null;
}

export interface RouteReference {
  id: string;
  slug: string;
  nameEs: string;
  nameEn: string;
  difficulty: string;
  days: number;
  startLatitude: number;
  startLongitude: number;
}

export interface GuideReference {
  id: string;
  userId: string;
  user?: ProviderUserReference;
}

export interface AgencyReference {
  id: string;
  userId: string;
  legalName: string;
  ratingAverage: number;
  hiddenUntil: Date | null;
  user?: { phone: string | null };
}

export interface RouteRules {
  id: string;
  nameEs: string;
  days: number;
  isPublished: boolean;
  startTimeFrom: string;
  startTimeTo: string;
  privatePrice: number;
  privateMaxPeople: number;
  groupMinPrice: number;
  groupMaxPeople: number;
}

export interface ProviderAccount {
  id: string;
  email: string;
  emailVerifiedAt: Date | null;
  firstName: string;
  lastName: string;
  phone: string | null;
  country: string | null;
  language: string;
  role: string;
  status: string;
  createdAt: Date;
}
