import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { PointOfInterestRepository } from '../../application/ports/point-of-interest.repository.js';
import type {
  NewPointOfInterest,
  PointOfInterest,
} from '../../domain/route.js';
import { PointOfInterest as PointOfInterestOrm } from './point-of-interest.entity.js';
import { toDomainPoint } from './route.mapper.js';

@Injectable()
export class TypeOrmPointOfInterestRepository implements PointOfInterestRepository {
  constructor(
    @InjectRepository(PointOfInterestOrm)
    private readonly repository: Repository<PointOfInterestOrm>,
  ) {}

  async insert(data: NewPointOfInterest): Promise<PointOfInterest> {
    const saved = await this.repository.save(
      Object.assign(new PointOfInterestOrm(), data),
    );
    return toDomainPoint(saved);
  }

  async findInRoute(
    routeId: string,
    pointId: string,
  ): Promise<PointOfInterest | null> {
    const found = await this.repository.findOne({
      where: { id: pointId, routeId },
    });
    return found ? toDomainPoint(found) : null;
  }

  async save(point: PointOfInterest): Promise<PointOfInterest> {
    const saved = await this.repository.save(
      Object.assign(new PointOfInterestOrm(), point),
    );
    return toDomainPoint(saved);
  }

  async deleteInRoute(routeId: string, pointId: string): Promise<boolean> {
    const result = await this.repository.delete({ id: pointId, routeId });
    return Boolean(result.affected);
  }

  async findItineraryStops(
    routeId: string,
    tx?: TransactionContext,
  ): Promise<PointOfInterest[]> {
    const repository = tx
      ? (tx as EntityManager).getRepository(PointOfInterestOrm)
      : this.repository;
    const stops = await repository.find({
      where: { routeId, isItineraryStop: true },
    });
    return stops.map(toDomainPoint);
  }

  countItineraryStops(routeId: string): Promise<number> {
    return this.repository.count({ where: { routeId, isItineraryStop: true } });
  }
}
