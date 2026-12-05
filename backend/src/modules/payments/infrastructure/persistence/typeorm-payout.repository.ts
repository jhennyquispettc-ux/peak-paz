import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { Page } from '../../../../common/domain/page.js';
import type { PayoutRepository } from '../../application/ports/payout.repository.js';
import type {
  NewPayout,
  Payout,
  PayoutPageFilters,
} from '../../domain/payment.js';
import { PayoutStatus } from '../../domain/payments.enums.js';
import { toDomainPayout, toOrmPayout } from './payment.mapper.js';
import { Payout as PayoutOrm } from './payout.entity.js';

@Injectable()
export class TypeOrmPayoutRepository implements PayoutRepository {
  constructor(
    @InjectRepository(PayoutOrm)
    private readonly payouts: Repository<PayoutOrm>,
  ) {}

  async insertIfMissing(
    data: NewPayout,
    tx: TransactionContext,
  ): Promise<void> {
    await (tx as EntityManager)
      .createQueryBuilder()
      .insert()
      .into(PayoutOrm)
      .values(data)
      .orIgnore()
      .execute();
  }

  existsForBooking(
    bookingId: string,
    tx: TransactionContext,
  ): Promise<boolean> {
    return (tx as EntityManager)
      .getRepository(PayoutOrm)
      .exists({ where: { bookingId } });
  }

  async findPendingForBookingForUpdate(
    bookingId: string,
    tx: TransactionContext,
  ): Promise<Payout | null> {
    const found = await (tx as EntityManager)
      .getRepository(PayoutOrm)
      .createQueryBuilder('payout')
      .where('payout.bookingId = :bookingId', { bookingId })
      .andWhere('payout.status = :pending', { pending: PayoutStatus.PENDING })
      .setLock('pessimistic_write')
      .getOne();
    return found ? toDomainPayout(found) : null;
  }

  async save(payout: Payout, tx?: TransactionContext): Promise<Payout> {
    const repository =
      (tx as EntityManager | undefined)?.getRepository(PayoutOrm) ??
      this.payouts;
    const saved = await repository.save(toOrmPayout(payout));
    return toDomainPayout(saved);
  }

  async findById(id: string): Promise<Payout | null> {
    const found = await this.payouts.findOne({
      where: { id },
      relations: {
        booking: {
          route: true,
          guideProfile: { user: true },
          groupDeparture: { route: true, agency: true },
        },
      },
    });
    return found ? toDomainPayout(found) : null;
  }

  async findPage(filters: PayoutPageFilters): Promise<Page<Payout>> {
    const query = this.payouts
      .createQueryBuilder('payout')
      .innerJoinAndSelect('payout.booking', 'booking')
      .leftJoinAndSelect('booking.route', 'route')
      .leftJoinAndSelect('booking.groupDeparture', 'departure')
      .leftJoinAndSelect('departure.route', 'departureRoute')
      .leftJoinAndSelect('departure.agency', 'agency')
      .leftJoinAndSelect('booking.guideProfile', 'guideProfile')
      .leftJoinAndSelect('guideProfile.user', 'guideUser')
      .orderBy('payout.createdAt', 'DESC')
      .skip(filters.skip)
      .take(filters.take);

    if (filters.status) {
      query.andWhere('payout.status = :status', { status: filters.status });
    }
    if (filters.guideProfileId) {
      query.andWhere('booking.guideProfileId = :guideProfileId', {
        guideProfileId: filters.guideProfileId,
      });
    }
    if (filters.agencyId) {
      query.andWhere('departure.agencyId = :agencyId', {
        agencyId: filters.agencyId,
      });
    }
    const [items, total] = await query.getManyAndCount();
    return { items: items.map(toDomainPayout), total };
  }
}
