import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { Page } from '../../../../common/domain/page.js';
import type {
  TourHelpPageFilters,
  TourHelpRepository,
} from '../../application/ports/tour-help.repository.js';
import { TourHelpStatus } from '../../domain/bookings.enums.js';
import type {
  NewTourHelpRequest,
  TourHelpRequest,
} from '../../domain/tour-help-request.js';
import { toDomainTourHelp, toOrmTourHelp } from './booking.mapper.js';
import { TourHelpRequest as TourHelpRequestOrm } from './tour-help-request.entity.js';

const DETAIL_RELATIONS = {
  booking: {
    route: true,
    tourist: true,
    guideProfile: { user: true },
    groupDeparture: { route: true, agency: { user: true } },
  },
} as const;

@Injectable()
export class TypeOrmTourHelpRepository implements TourHelpRepository {
  constructor(
    @InjectRepository(TourHelpRequestOrm)
    private readonly requests: Repository<TourHelpRequestOrm>,
  ) {}

  async insert(
    data: NewTourHelpRequest,
    tx: TransactionContext,
  ): Promise<TourHelpRequest> {
    const repository = (tx as EntityManager).getRepository(TourHelpRequestOrm);
    const saved = await repository.save(repository.create(data));
    return toDomainTourHelp(saved);
  }

  async save(
    help: TourHelpRequest,
    tx: TransactionContext,
  ): Promise<TourHelpRequest> {
    const saved = await (tx as EntityManager)
      .getRepository(TourHelpRequestOrm)
      .save(toOrmTourHelp(help));
    return toDomainTourHelp(saved);
  }

  hasOpen(bookingId: string, tx: TransactionContext): Promise<boolean> {
    return (tx as EntityManager)
      .getRepository(TourHelpRequestOrm)
      .exists({ where: { bookingId, status: TourHelpStatus.OPEN } });
  }

  async findById(
    id: string,
    tx?: TransactionContext,
  ): Promise<TourHelpRequest | null> {
    const repository =
      (tx as EntityManager | undefined)?.getRepository(TourHelpRequestOrm) ??
      this.requests;
    const found = await repository.findOne({
      where: { id },
      relations: DETAIL_RELATIONS,
    });
    return found ? toDomainTourHelp(found) : null;
  }

  async lockById(id: string, tx: TransactionContext): Promise<void> {
    await (tx as EntityManager)
      .getRepository(TourHelpRequestOrm)
      .createQueryBuilder('help')
      .where('help.id = :id', { id })
      .setLock('pessimistic_write')
      .getOne();
  }

  async findByBooking(bookingId: string): Promise<TourHelpRequest[]> {
    const found = await this.requests.find({
      where: { bookingId },
      relations: { booking: true },
      order: { createdAt: 'DESC' },
    });
    return found.map(toDomainTourHelp);
  }

  async findPage(filters: TourHelpPageFilters): Promise<Page<TourHelpRequest>> {
    const [items, total] = await this.requests.findAndCount({
      where: filters.status ? { status: filters.status } : {},
      relations: DETAIL_RELATIONS,
      order: { createdAt: 'ASC' },
      skip: filters.skip,
      take: filters.take,
    });
    return { items: items.map(toDomainTourHelp), total };
  }
}
