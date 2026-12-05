import type { Page } from '../../../../common/domain/page.js';
import type { VerificationStatus } from '../../../../common/enums/verification-status.enum.js';
import type {
  GuideRouteLink,
  GuideRouteRequest,
} from '../../domain/guide-profile.js';

export interface GuideRouteRequestFilters {
  status?: VerificationStatus;
  skip: number;
  take: number;
}

export interface GuideRouteRepository {
  find(guideProfileId: string, routeId: string): Promise<GuideRouteLink | null>;
  save(
    guideRoute: Omit<GuideRouteLink, 'id'> & { id?: string },
  ): Promise<GuideRouteLink>;
  delete(guideProfileId: string, routeId: string): Promise<boolean>;
  findRequestById(id: string): Promise<GuideRouteRequest | null>;
  findRequestPage(
    filters: GuideRouteRequestFilters,
  ): Promise<Page<GuideRouteRequest>>;
  saveDecision(request: GuideRouteRequest): Promise<void>;
}

export const GUIDE_ROUTE_REPOSITORY = Symbol('GUIDE_ROUTE_REPOSITORY');
