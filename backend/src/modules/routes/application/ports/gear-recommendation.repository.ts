import type {
  GearRecommendation,
  NewGearRecommendation,
} from '../../domain/route.js';

export interface GearRecommendationRepository {
  insert(data: NewGearRecommendation): Promise<GearRecommendation>;
  findInRoute(
    routeId: string,
    gearId: string,
  ): Promise<GearRecommendation | null>;
  save(gear: GearRecommendation): Promise<GearRecommendation>;
  deleteInRoute(routeId: string, gearId: string): Promise<boolean>;
}

export const GEAR_RECOMMENDATION_REPOSITORY = Symbol(
  'GEAR_RECOMMENDATION_REPOSITORY',
);
