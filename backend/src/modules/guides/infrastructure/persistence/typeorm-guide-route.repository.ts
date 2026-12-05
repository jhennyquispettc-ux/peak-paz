import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { Page } from '../../../../common/domain/page.js';
import type {
  GuideRouteRepository,
  GuideRouteRequestFilters,
} from '../../application/ports/guide-route.repository.js';
import type {
  GuideRouteLink,
  GuideRouteRequest,
} from '../../domain/guide-profile.js';
import { GuideRoute as GuideRouteOrm } from './guide-route.entity.js';
import {
  toDomainGuideLink,
  toDomainGuideRouteRequest,
} from './guide.mapper.js';

const REQUEST_RELATIONS = { route: true, guideProfile: { user: true } };

@Injectable()
export class TypeOrmGuideRouteRepository implements GuideRouteRepository {
  constructor(
    @InjectRepository(GuideRouteOrm)
    private readonly repository: Repository<GuideRouteOrm>,
  ) {}

  async find(
    guideProfileId: string,
    routeId: string,
  ): Promise<GuideRouteLink | null> {
    const found = await this.repository.findOne({
      where: { guideProfileId, routeId },
    });
    return found ? toDomainGuideLink(found) : null;
  }

  async save(
    guideRoute: Omit<GuideRouteLink, 'id'> & { id?: string },
  ): Promise<GuideRouteLink> {
    const saved = await this.repository.save(
      Object.assign(new GuideRouteOrm(), guideRoute),
    );
    return toDomainGuideLink(saved);
  }

  async delete(guideProfileId: string, routeId: string): Promise<boolean> {
    const result = await this.repository.delete({ guideProfileId, routeId });
    return Boolean(result.affected);
  }

  async findRequestById(id: string): Promise<GuideRouteRequest | null> {
    const found = await this.repository.findOne({
      where: { id },
      relations: REQUEST_RELATIONS,
    });
    return found ? toDomainGuideRouteRequest(found) : null;
  }

  async findRequestPage(
    filters: GuideRouteRequestFilters,
  ): Promise<Page<GuideRouteRequest>> {
    const [items, total] = await this.repository.findAndCount({
      where: filters.status ? { status: filters.status } : {},
      relations: REQUEST_RELATIONS,
      order: { route: { nameEs: 'ASC' } },
      skip: filters.skip,
      take: filters.take,
    });
    return { items: items.map(toDomainGuideRouteRequest), total };
  }

  async saveDecision(request: GuideRouteRequest): Promise<void> {
    await this.repository.save(
      Object.assign(new GuideRouteOrm(), {
        id: request.id,
        guideProfileId: request.guideProfileId,
        routeId: request.routeId,
        status: request.status,
        reviewedById: request.reviewedById,
        reviewedAt: request.reviewedAt,
      }),
    );
  }
}
