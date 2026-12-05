import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { Page } from '../../../../common/domain/page.js';
import type { RouteRepository } from '../../application/ports/route.repository.js';
import type {
  NewRoute,
  Route,
  RouteFilters,
  RouteSummary,
} from '../../domain/route.js';
import { Route as RouteOrm } from './route.entity.js';
import { Species as SpeciesOrm } from './species.entity.js';
import { toDomainRoute, toOrmRoute } from './route.mapper.js';

const DETAIL_RELATIONS = {
  pointsOfInterest: true,
  gearRecommendations: true,
  photos: true,
  species: true,
};

const SUMMARY_COLUMNS = [
  'route.id',
  'route.slug',
  'route.nameEs',
  'route.nameEn',
  'route.difficulty',
  'route.autonomyLevel',
  'route.days',
  'route.distanceKm',
  'route.elevationGainM',
  'route.maxAltitudeM',
  'route.privatePrice',
  'route.groupMinPrice',
  'route.startLatitude',
  'route.startLongitude',
  'route.isPublished',
];

@Injectable()
export class TypeOrmRouteRepository implements RouteRepository {
  constructor(
    @InjectRepository(RouteOrm)
    private readonly repository: Repository<RouteOrm>,
  ) {}

  async findById(id: string, tx?: TransactionContext): Promise<Route | null> {
    const found = await this.repositoryFor(tx).findOne({ where: { id } });
    return found ? toDomainRoute(found) : null;
  }

  async findDetailById(id: string): Promise<Route | null> {
    const found = await this.repository.findOne({
      where: { id },
      relations: DETAIL_RELATIONS,
    });
    return found ? toDomainRoute(found) : null;
  }

  async findPublishedBySlug(slug: string): Promise<Route | null> {
    const found = await this.repository.findOne({
      where: { slug, isPublished: true },
    });
    return found ? toDomainRoute(found) : null;
  }

  async findPublishedDetailBySlug(slug: string): Promise<Route | null> {
    const found = await this.repository.findOne({
      where: { slug, isPublished: true },
      relations: DETAIL_RELATIONS,
    });
    return found ? toDomainRoute(found) : null;
  }

  async findPage(filters: RouteFilters): Promise<Page<RouteSummary>> {
    const query = this.repository
      .createQueryBuilder('route')
      .select(SUMMARY_COLUMNS)
      .leftJoinAndSelect('route.photos', 'photo')
      .orderBy('route.nameEs', 'ASC')
      .addOrderBy('photo.sortOrder', 'ASC')
      .skip(filters.skip)
      .take(filters.take);

    if (filters.isPublished !== undefined) {
      query.andWhere('route.isPublished = :isPublished', {
        isPublished: filters.isPublished,
      });
    }
    if (filters.difficulty) {
      query.andWhere('route.difficulty = :difficulty', {
        difficulty: filters.difficulty,
      });
    }
    if (filters.maxDays) {
      query.andWhere('route.days <= :maxDays', { maxDays: filters.maxDays });
    }
    if (filters.search) {
      query.andWhere(
        '(route.nameEs ILIKE :search OR route.nameEn ILIKE :search)',
        { search: `%${filters.search}%` },
      );
    }

    const [items, total] = await query.getManyAndCount();
    return { items: items.map(toDomainRoute), total };
  }

  async insert(data: NewRoute): Promise<Route> {
    const saved = await this.repository.save(
      Object.assign(new RouteOrm(), data),
    );
    return toDomainRoute(saved);
  }

  async save(route: Route): Promise<Route> {
    return toDomainRoute(await this.repository.save(toOrmRoute(route)));
  }

  async softDelete(id: string): Promise<void> {
    await this.repository.softDelete({ id });
  }

  async replaceSpecies(routeId: string, speciesIds: string[]): Promise<void> {
    const route = await this.repository.findOne({
      where: { id: routeId },
      relations: { species: true },
    });
    if (!route) return;
    route.species = speciesIds.map((id) =>
      Object.assign(new SpeciesOrm(), { id }),
    );
    await this.repository.save(route);
  }

  private repositoryFor(tx?: TransactionContext): Repository<RouteOrm> {
    return tx ? (tx as EntityManager).getRepository(RouteOrm) : this.repository;
  }
}
