import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { Page } from '../../../../common/domain/page.js';
import type { SanctionedProvider } from '../../../../common/domain/provider.js';
import { providerFilterSql } from '../../../../common/infrastructure/provider-filter-sql.js';
import type {
  ReviewPageFilters,
  ReviewRepository,
} from '../../application/ports/review.repository.js';
import type {
  NewReview,
  RatingSummary,
  Review,
  ReviewVisibility,
} from '../../domain/review.js';
import { toDomainReview } from './review.mapper.js';
import { Review as ReviewOrm } from './review.entity.js';

@Injectable()
export class TypeOrmReviewRepository implements ReviewRepository {
  constructor(
    @InjectRepository(ReviewOrm)
    private readonly reviews: Repository<ReviewOrm>,
  ) {}

  async insert(data: NewReview, tx: TransactionContext): Promise<void> {
    const repository = (tx as EntityManager).getRepository(ReviewOrm);
    await repository.save(repository.create(data));
  }

  async updateVisibility(
    id: string,
    visibility: ReviewVisibility,
    tx: TransactionContext,
  ): Promise<void> {
    await (tx as EntityManager)
      .getRepository(ReviewOrm)
      .update({ id }, visibility);
  }

  existsForBooking(
    bookingId: string,
    tx: TransactionContext,
  ): Promise<boolean> {
    return (tx as EntityManager)
      .getRepository(ReviewOrm)
      .exists({ where: { bookingId } });
  }

  async findByBooking(bookingId: string): Promise<Review | null> {
    const found = await this.query()
      .where('review.bookingId = :bookingId', { bookingId })
      .getOne();
    return found ? toDomainReview(found) : null;
  }

  async findById(id: string, tx?: TransactionContext): Promise<Review | null> {
    const found = await this.query(tx as EntityManager | undefined)
      .where('review.id = :id', { id })
      .getOne();
    return found ? toDomainReview(found) : null;
  }

  async lockById(id: string, tx: TransactionContext): Promise<void> {
    await (tx as EntityManager)
      .getRepository(ReviewOrm)
      .createQueryBuilder('review')
      .select('review.id')
      .where('review.id = :id', { id })
      .setLock('pessimistic_write')
      .getOne();
  }

  async ratingFor(
    provider: SanctionedProvider,
    tx: TransactionContext,
  ): Promise<RatingSummary> {
    const row = await (tx as EntityManager)
      .getRepository(ReviewOrm)
      .createQueryBuilder('review')
      .innerJoin('review.booking', 'booking')
      .leftJoin('booking.groupDeparture', 'departure')
      .select('COALESCE(AVG(review.rating), 0)', 'average')
      .addSelect('COUNT(review.id)', 'count')
      .where(providerFilterSql(provider.kind), { providerId: provider.id })
      .andWhere('review.hiddenAt IS NULL')
      .getRawOne<{ average: string; count: string }>();
    return {
      average: Number(row?.average ?? 0),
      count: Number(row?.count ?? 0),
    };
  }

  async findPage(filters: ReviewPageFilters): Promise<Page<Review>> {
    const query = this.query()
      .orderBy('review.createdAt', 'DESC')
      .skip(filters.skip)
      .take(filters.take);
    if (filters.provider) {
      query.andWhere(providerFilterSql(filters.provider.kind), {
        providerId: filters.provider.id,
      });
    }
    if (filters.hidden !== undefined) {
      query.andWhere(
        filters.hidden
          ? 'review.hiddenAt IS NOT NULL'
          : 'review.hiddenAt IS NULL',
      );
    }
    const [items, total] = await query.getManyAndCount();
    return { items: items.map(toDomainReview), total };
  }

  private query(manager?: EntityManager) {
    const repository = manager?.getRepository(ReviewOrm) ?? this.reviews;
    return repository
      .createQueryBuilder('review')
      .innerJoinAndSelect('review.booking', 'booking')
      .leftJoinAndSelect('booking.tourist', 'tourist')
      .leftJoinAndSelect('booking.route', 'route')
      .leftJoinAndSelect('booking.guideProfile', 'guide')
      .leftJoinAndSelect('guide.user', 'guideUser')
      .leftJoinAndSelect('booking.groupDeparture', 'departure')
      .leftJoinAndSelect('departure.route', 'departureRoute')
      .leftJoinAndSelect('departure.agency', 'agency');
  }
}
