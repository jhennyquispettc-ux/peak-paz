import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { Page } from '../../../../common/domain/page.js';
import type { SanctionedProvider } from '../../../../common/domain/provider.js';
import { providerFilterSql } from '../../../../common/infrastructure/provider-filter-sql.js';
import type {
  CancellationReviewPageFilters,
  CancellationReviewRepository,
} from '../../application/ports/cancellation-review.repository.js';
import type {
  CancellationResolutionRecord,
  CancellationReview,
  NewCancellationReview,
} from '../../domain/strike.js';
import { CancellationReview as CancellationReviewOrm } from './cancellation-review.entity.js';
import { toDomainCancellationReview } from './strike.mapper.js';

@Injectable()
export class TypeOrmCancellationReviewRepository implements CancellationReviewRepository {
  constructor(
    @InjectRepository(CancellationReviewOrm)
    private readonly reviews: Repository<CancellationReviewOrm>,
  ) {}

  async insert(
    data: NewCancellationReview,
    tx: TransactionContext,
  ): Promise<CancellationReview> {
    const repository = (tx as EntityManager).getRepository(
      CancellationReviewOrm,
    );
    return toDomainCancellationReview(
      await repository.save(repository.create(data)),
    );
  }

  async recordResolution(
    id: string,
    resolution: CancellationResolutionRecord,
    tx: TransactionContext,
  ): Promise<void> {
    await (tx as EntityManager)
      .getRepository(CancellationReviewOrm)
      .update({ id }, resolution);
  }

  async recordSettlement(
    id: string,
    fineSettled: number,
    tx: TransactionContext,
  ): Promise<void> {
    await (tx as EntityManager)
      .getRepository(CancellationReviewOrm)
      .update({ id }, { fineSettled });
  }

  async findById(
    id: string,
    tx?: TransactionContext,
  ): Promise<CancellationReview | null> {
    const found = await this.query(tx as EntityManager | undefined)
      .where('review.id = :id', { id })
      .getOne();
    return found ? toDomainCancellationReview(found) : null;
  }

  async lockById(id: string, tx: TransactionContext): Promise<void> {
    await (tx as EntityManager)
      .getRepository(CancellationReviewOrm)
      .createQueryBuilder('review')
      .select('review.id')
      .where('review.id = :id', { id })
      .setLock('pessimistic_write')
      .getOne();
  }

  async findPage(
    filters: CancellationReviewPageFilters,
  ): Promise<Page<CancellationReview>> {
    const query = this.query().skip(filters.skip).take(filters.take);
    if (filters.status) {
      query.andWhere('review.status = :status', { status: filters.status });
    }
    const [items, total] = await query.getManyAndCount();
    return { items: items.map(toDomainCancellationReview), total };
  }

  async findUnsettledFinesForUpdate(
    provider: SanctionedProvider,
    tx: TransactionContext,
  ): Promise<CancellationReview[]> {
    const found = await (tx as EntityManager)
      .getRepository(CancellationReviewOrm)
      .createQueryBuilder('review')
      .leftJoin('review.booking', 'booking')
      .leftJoin('review.groupDeparture', 'departure')
      .where(providerFilterSql(provider.kind), { providerId: provider.id })
      .andWhere('review.fineAmount > review.fineSettled')
      .orderBy('review.createdAt', 'ASC')
      .setLock('pessimistic_write', undefined, ['review'])
      .getMany();
    return found.map(toDomainCancellationReview);
  }

  async sumPendingFines(provider: SanctionedProvider): Promise<number> {
    const row = await this.reviews
      .createQueryBuilder('review')
      .leftJoin('review.booking', 'booking')
      .leftJoin('review.groupDeparture', 'departure')
      .select(
        'COALESCE(SUM(review.fineAmount - review.fineSettled), 0)',
        'total',
      )
      .where(providerFilterSql(provider.kind), { providerId: provider.id })
      .getRawOne<{ total: string }>();
    return Number(row?.total ?? 0);
  }

  private query(manager?: EntityManager) {
    const repository =
      manager?.getRepository(CancellationReviewOrm) ?? this.reviews;
    return repository
      .createQueryBuilder('review')
      .leftJoinAndSelect('review.booking', 'booking')
      .leftJoinAndSelect('booking.route', 'route')
      .leftJoinAndSelect('booking.guideProfile', 'guide')
      .leftJoinAndSelect('guide.user', 'guideUser')
      .leftJoinAndSelect('review.groupDeparture', 'departure')
      .leftJoinAndSelect('departure.route', 'departureRoute')
      .leftJoinAndSelect('departure.agency', 'agency')
      .orderBy('review.createdAt', 'ASC');
  }
}
