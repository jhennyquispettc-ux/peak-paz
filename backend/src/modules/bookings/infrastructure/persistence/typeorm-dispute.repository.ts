import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { Page } from '../../../../common/domain/page.js';
import type {
  DisputePageFilters,
  DisputeRepository,
} from '../../application/ports/dispute.repository.js';
import type { Dispute, NewDispute } from '../../domain/dispute.js';
import { toDomainDispute, toOrmDispute } from './booking.mapper.js';
import { Dispute as DisputeOrm } from './dispute.entity.js';

@Injectable()
export class TypeOrmDisputeRepository implements DisputeRepository {
  constructor(
    @InjectRepository(DisputeOrm)
    private readonly disputes: Repository<DisputeOrm>,
  ) {}

  async insert(data: NewDispute, tx: TransactionContext): Promise<Dispute> {
    const repository = (tx as EntityManager).getRepository(DisputeOrm);
    const saved = await repository.save(repository.create(data));
    return toDomainDispute(saved);
  }

  async save(dispute: Dispute, tx: TransactionContext): Promise<Dispute> {
    const saved = await (tx as EntityManager)
      .getRepository(DisputeOrm)
      .save(toOrmDispute(dispute));
    return toDomainDispute(saved);
  }

  existsForBooking(
    bookingId: string,
    tx: TransactionContext,
  ): Promise<boolean> {
    return (tx as EntityManager)
      .getRepository(DisputeOrm)
      .exists({ where: { bookingId } });
  }

  async findById(id: string, tx?: TransactionContext): Promise<Dispute | null> {
    const found = await this.query(tx)
      .where('dispute.id = :id', { id })
      .getOne();
    return found ? toDomainDispute(found) : null;
  }

  async lockById(id: string, tx: TransactionContext): Promise<void> {
    await (tx as EntityManager)
      .getRepository(DisputeOrm)
      .createQueryBuilder('dispute')
      .select('dispute.id')
      .where('dispute.id = :id', { id })
      .setLock('pessimistic_write')
      .getOne();
  }

  async findPage(filters: DisputePageFilters): Promise<Page<Dispute>> {
    const query = this.query().skip(filters.skip).take(filters.take);
    if (filters.status) {
      query.andWhere('dispute.status = :status', { status: filters.status });
    }
    const [items, total] = await query.getManyAndCount();
    return { items: items.map(toDomainDispute), total };
  }

  private query(tx?: TransactionContext) {
    const repository =
      (tx as EntityManager | undefined)?.getRepository(DisputeOrm) ??
      this.disputes;
    return repository
      .createQueryBuilder('dispute')
      .innerJoinAndSelect('dispute.booking', 'booking')
      .leftJoinAndSelect('booking.route', 'route')
      .leftJoinAndSelect('booking.guideProfile', 'guide')
      .leftJoinAndSelect('guide.user', 'guideUser')
      .leftJoinAndSelect('booking.tourist', 'tourist')
      .orderBy('dispute.createdAt', 'ASC');
  }
}
