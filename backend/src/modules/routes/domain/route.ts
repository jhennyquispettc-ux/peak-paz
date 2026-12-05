import type { LineString } from './line-string.js';
import type {
  AutonomyLevel,
  Difficulty,
  GearCategory,
  PointOfInterestType,
  SpeciesKind,
} from './routes.enums.js';

export interface PointOfInterest {
  id: string;
  routeId: string;
  type: PointOfInterestType;
  nameEs: string;
  nameEn: string;
  descriptionEs: string | null;
  descriptionEn: string | null;
  latitude: number;
  longitude: number;
  altitudeM: number | null;
  isItineraryStop: boolean;
  stageOrder: number | null;
  dayNumber: number | null;
  minutesFromPrevious: number | null;
  isOvernight: boolean;
}

export interface GearRecommendation {
  id: string;
  routeId: string;
  category: GearCategory;
  descriptionEs: string;
  descriptionEn: string;
  estimatedWeightG: number | null;
  isRequired: boolean;
}

export interface RoutePhoto {
  id: string;
  routeId: string;
  url: string;
  publicId: string;
  credit: string | null;
  sortOrder: number;
}

export interface Species {
  id: string;
  commonNameEs: string;
  commonNameEn: string;
  scientificName: string | null;
  kind: SpeciesKind;
  photoUrl: string | null;
}

export interface Route {
  id: string;
  slug: string;
  nameEs: string;
  nameEn: string;
  descriptionEs: string;
  descriptionEn: string;
  difficulty: Difficulty;
  autonomyLevel: AutonomyLevel;
  days: number;
  distanceKm: number;
  elevationGainM: number;
  elevationLossM: number;
  maxAltitudeM: number;
  startTimeFrom: string;
  startTimeTo: string;
  howToGetThereEs: string;
  howToGetThereEn: string;
  bestSeasonEs: string | null;
  bestSeasonEn: string | null;
  emergencyContacts: string;
  startLatitude: number;
  startLongitude: number;
  track: LineString | null;
  privatePrice: number;
  privateMaxPeople: number;
  groupMinPrice: number;
  groupMaxPeople: number;
  isPublished: boolean;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  pointsOfInterest?: PointOfInterest[];
  gearRecommendations?: GearRecommendation[];
  photos?: RoutePhoto[];
  species?: Species[];
}

export type RouteSummary = Pick<
  Route,
  | 'id'
  | 'slug'
  | 'nameEs'
  | 'nameEn'
  | 'difficulty'
  | 'autonomyLevel'
  | 'days'
  | 'distanceKm'
  | 'elevationGainM'
  | 'maxAltitudeM'
  | 'privatePrice'
  | 'groupMinPrice'
  | 'startLatitude'
  | 'startLongitude'
  | 'isPublished'
  | 'photos'
>;

export interface RouteDraft {
  slug?: string;
  nameEs: string;
  nameEn: string;
  descriptionEs: string;
  descriptionEn: string;
  difficulty: Difficulty;
  autonomyLevel: AutonomyLevel;
  days: number;
  distanceKm: number;
  elevationGainM: number;
  elevationLossM: number;
  maxAltitudeM: number;
  startTimeFrom: string;
  startTimeTo: string;
  howToGetThereEs: string;
  howToGetThereEn: string;
  bestSeasonEs?: string;
  bestSeasonEn?: string;
  emergencyContacts: string;
  startLatitude: number;
  startLongitude: number;
  privatePrice: number;
  privateMaxPeople?: number;
  groupMinPrice: number;
  groupMaxPeople: number;
}

export type RoutePatch = Partial<RouteDraft>;

export interface NewRoute extends Omit<RouteDraft, 'slug'> {
  slug: string;
  isPublished: boolean;
}

export interface PointOfInterestDraft {
  type: PointOfInterestType;
  nameEs: string;
  nameEn: string;
  descriptionEs?: string;
  descriptionEn?: string;
  latitude: number;
  longitude: number;
  altitudeM?: number;
  isItineraryStop?: boolean;
  stageOrder?: number;
  dayNumber?: number;
  minutesFromPrevious?: number;
  isOvernight?: boolean;
}

export type PointOfInterestPatch = Partial<PointOfInterestDraft>;

export interface NewPointOfInterest extends PointOfInterestDraft {
  routeId: string;
}

export interface GearRecommendationDraft {
  category: GearCategory;
  descriptionEs: string;
  descriptionEn: string;
  estimatedWeightG?: number;
  isRequired?: boolean;
}

export type GearRecommendationPatch = Partial<GearRecommendationDraft>;

export interface NewGearRecommendation extends GearRecommendationDraft {
  routeId: string;
}

export interface RoutePhotoDraft {
  url: string;
  publicId: string;
  credit?: string;
  sortOrder?: number;
}

export interface NewRoutePhoto extends RoutePhotoDraft {
  routeId: string;
}

export interface SpeciesDraft {
  commonNameEs: string;
  commonNameEn: string;
  scientificName?: string;
  kind: SpeciesKind;
  photoUrl?: string;
}

export type SpeciesPatch = Partial<SpeciesDraft>;

export interface RouteFilters {
  skip: number;
  take: number;
  difficulty?: Difficulty;
  maxDays?: number;
  search?: string;
  isPublished?: boolean;
}
