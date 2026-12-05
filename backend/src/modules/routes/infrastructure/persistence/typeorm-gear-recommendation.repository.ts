import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { GearRecommendationRepository } from '../../application/ports/gear-recommendation.repository.js';
import type {
  GearRecommendation,
  NewGearRecommendation,
} from '../../domain/route.js';
import { GearRecommendation as GearRecommendationOrm } from './gear-recommendation.entity.js';
import { toDomainGear } from './route.mapper.js';

@Injectable()
export class TypeOrmGearRecommendationRepository implements GearRecommendationRepository {
  constructor(
    @InjectRepository(GearRecommendationOrm)
    private readonly repository: Repository<GearRecommendationOrm>,
  ) {}

  async insert(data: NewGearRecommendation): Promise<GearRecommendation> {
    const saved = await this.repository.save(
      Object.assign(new GearRecommendationOrm(), data),
    );
    return toDomainGear(saved);
  }

  async findInRoute(
    routeId: string,
    gearId: string,
  ): Promise<GearRecommendation | null> {
    const found = await this.repository.findOne({
      where: { id: gearId, routeId },
    });
    return found ? toDomainGear(found) : null;
  }

  async save(gear: GearRecommendation): Promise<GearRecommendation> {
    const saved = await this.repository.save(
      Object.assign(new GearRecommendationOrm(), gear),
    );
    return toDomainGear(saved);
  }

  async deleteInRoute(routeId: string, gearId: string): Promise<boolean> {
    const result = await this.repository.delete({ id: gearId, routeId });
    return Boolean(result.affected);
  }
}
