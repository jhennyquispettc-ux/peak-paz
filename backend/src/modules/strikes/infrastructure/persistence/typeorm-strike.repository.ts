import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { Page } from '../../../../common/domain/page.js';
import type { SanctionedProvider } from '../../../../common/domain/provider.js';
import { providerFilterSql } from '../../../../common/infrastructure/provider-filter-sql.js';
import type {
  StrikePageFilters,
  StrikeRepository,
} from '../../application/ports/strike.repository.js';
import type { NewStrike, Strike } from '../../domain/strike.js';
import { StrikeStatus } from '../../domain/strikes.enums.js';
import { toDomainStrike } from './strike.mapper.js';
import { Strike as StrikeOrm } from './strike.entity.js';

@Injectable()
export class TypeOrmStrikeRepository implements StrikeRepository {
  constructor(
    @InjectRepository(StrikeOrm)
    private readonly strikes: Repository<StrikeOrm>,
  ) {}

  async insert(data: NewStrike, tx: TransactionContext): Promise<Strike> {
    const repository = (tx as EntityManager).getRepository(StrikeOrm);
    return toDomainStrike(await repository.save(repository.create(data)));
  }

  async findById(id: string): Promise<Strike | null> {
    const found = await this.query().where('strike.id = :id', { id }).getOne();
    return found ? toDomainStrike(found) : null;
  }

  async updateStatus(id: string, status: StrikeStatus): Promise<void> {
    await this.strikes.update({ id }, { status });
  }

  async countActive(
    provider: SanctionedProvider,
    now: Date,
    tx?: TransactionContext,
  ): Promise<number> {
    const repository =
      (tx as EntityManager | undefined)?.getRepository(StrikeOrm) ??
      this.strikes;
    const row = await repository
      .createQueryBuilder('strike')
      .leftJoin('strike.booking', 'booking')
      .leftJoin('strike.groupDeparture', 'departure')
      .select('COALESCE(SUM(strike.weight), 0)', 'total')
      .where(providerFilterSql(provider.kind), { providerId: provider.id })
      .andWhere('strike.status = :active', { active: StrikeStatus.ACTIVE })
      .andWhere('strike.expiresAt > :now', { now })
      .getRawOne<{ total: string }>();
    return Number(row?.total ?? 0);
  }

  async findForProvider(provider: SanctionedProvider): Promise<Strike[]> {
    const found = await this.query()
      .where(providerFilterSql(provider.kind), { providerId: provider.id })
      .getMany();
    return found.map(toDomainStrike);
  }

  async findPage(filters: StrikePageFilters): Promise<Page<Strike>> {
    const query = this.query().skip(filters.skip).take(filters.take);
    if (filters.status) {
      query.andWhere('strike.status = :status', { status: filters.status });
    }
    if (filters.provider) {
      query.andWhere(providerFilterSql(filters.provider.kind), {
        providerId: filters.provider.id,
      });
    }
    const [items, total] = await query.getManyAndCount();
    return { items: items.map(toDomainStrike), total };
  }

  async expireDue(now: Date): Promise<number> {
    const result = await this.strikes
      .createQueryBuilder()
      .update(StrikeOrm)
      .set({ status: StrikeStatus.EXPIRED })
      .where('status = :active', { active: StrikeStatus.ACTIVE })
      .andWhere('expires_at <= :now', { now })
      .execute();
    return result.affected ?? 0;
  }

  private query() {
    return this.strikes
      .createQueryBuilder('strike')
      .leftJoinAndSelect('strike.booking', 'booking')
      .leftJoinAndSelect('booking.route', 'route')
      .leftJoinAndSelect('booking.guideProfile', 'guide')
      .leftJoinAndSelect('guide.user', 'guideUser')
      .leftJoinAndSelect('strike.groupDeparture', 'departure')
      .leftJoinAndSelect('departure.route', 'departureRoute')
      .leftJoinAndSelect('departure.agency', 'agency')
      .orderBy('strike.createdAt', 'DESC');
  }
}
