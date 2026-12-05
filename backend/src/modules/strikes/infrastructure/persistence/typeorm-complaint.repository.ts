import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { Page } from '../../../../common/domain/page.js';
import { omit } from '../../../../common/infrastructure/omit.js';
import { toDomainBooking } from '../../../bookings/infrastructure/persistence/booking.mapper.js';
import type { ComplaintRepository } from '../../../payments/application/ports/complaint.repository.js';
import type {
  Complaint,
  ComplaintPageFilters,
  NewComplaint,
} from '../../../payments/domain/complaint.js';
import {
  ComplaintReason,
  ComplaintStatus,
} from '../../domain/strikes.enums.js';
import { Complaint as ComplaintOrm } from './complaint.entity.js';

function toDomainComplaint(orm: ComplaintOrm): Complaint {
  return {
    ...omit(orm, ['booking', 'resolvedBy']),
    booking: toDomainBooking(orm.booking),
  } as Complaint;
}

@Injectable()
export class TypeOrmComplaintRepository implements ComplaintRepository {
  constructor(
    @InjectRepository(ComplaintOrm)
    private readonly complaints: Repository<ComplaintOrm>,
  ) {}

  async insert(data: NewComplaint, tx: TransactionContext): Promise<void> {
    const repository = (tx as EntityManager).getRepository(ComplaintOrm);
    await repository.save(
      repository.create({
        ...data,
        reason: data.reason as ComplaintReason,
      }),
    );
  }

  async save(complaint: Complaint, tx: TransactionContext): Promise<void> {
    const orm = Object.assign(
      new ComplaintOrm(),
      omit(complaint, ['booking', 'createdAt']),
    );
    await (tx as EntityManager).getRepository(ComplaintOrm).save(orm);
  }

  existsForBooking(
    bookingId: string,
    tx: TransactionContext,
  ): Promise<boolean> {
    return (tx as EntityManager)
      .getRepository(ComplaintOrm)
      .exists({ where: { bookingId } });
  }

  async closeAsRefunded(
    bookingId: string,
    adminId: string,
    resolution: string,
    now: Date,
    tx: TransactionContext,
  ): Promise<void> {
    await (tx as EntityManager).getRepository(ComplaintOrm).update(
      { bookingId, status: ComplaintStatus.OPEN },
      {
        status: ComplaintStatus.ACCEPTED,
        refundPercent: 100,
        resolution,
        resolvedById: adminId,
        resolvedAt: now,
      },
    );
  }

  hasOpenForBooking(bookingId: string): Promise<boolean> {
    return this.complaints.exists({
      where: { bookingId, status: ComplaintStatus.OPEN },
    });
  }

  async openBookingIds(bookingIds: string[]): Promise<Set<string>> {
    if (bookingIds.length === 0) return new Set();
    const rows = await this.complaints
      .createQueryBuilder('complaint')
      .select('complaint.bookingId', 'bookingId')
      .where('complaint.bookingId IN (:...bookingIds)', { bookingIds })
      .andWhere('complaint.status = :open', { open: ComplaintStatus.OPEN })
      .getRawMany<{ bookingId: string }>();
    return new Set(rows.map((row) => row.bookingId));
  }

  async findByBooking(bookingId: string): Promise<Complaint | null> {
    const found = await this.query()
      .where('complaint.bookingId = :bookingId', { bookingId })
      .getOne();
    return found ? toDomainComplaint(found) : null;
  }

  async findById(
    id: string,
    tx?: TransactionContext,
  ): Promise<Complaint | null> {
    const found = await this.query(tx as EntityManager | undefined)
      .where('complaint.id = :id', { id })
      .getOne();
    return found ? toDomainComplaint(found) : null;
  }

  async lockById(id: string, tx: TransactionContext): Promise<void> {
    await (tx as EntityManager)
      .getRepository(ComplaintOrm)
      .createQueryBuilder('complaint')
      .select('complaint.id')
      .where('complaint.id = :id', { id })
      .setLock('pessimistic_write')
      .getOne();
  }

  async findPage(filters: ComplaintPageFilters): Promise<Page<Complaint>> {
    const query = this.query()
      .orderBy('complaint.createdAt', 'ASC')
      .skip(filters.skip)
      .take(filters.take);
    if (filters.status) {
      query.andWhere('complaint.status = :status', {
        status: filters.status as ComplaintStatus,
      });
    }
    const [items, total] = await query.getManyAndCount();
    return { items: items.map(toDomainComplaint), total };
  }

  private query(manager?: EntityManager) {
    const repository = manager?.getRepository(ComplaintOrm) ?? this.complaints;
    return repository
      .createQueryBuilder('complaint')
      .innerJoinAndSelect('complaint.booking', 'booking')
      .leftJoinAndSelect('booking.tourist', 'tourist')
      .leftJoinAndSelect('booking.route', 'route')
      .leftJoinAndSelect('booking.guideProfile', 'guide')
      .leftJoinAndSelect('guide.user', 'guideUser')
      .leftJoinAndSelect('booking.groupDeparture', 'departure')
      .leftJoinAndSelect('departure.route', 'departureRoute')
      .leftJoinAndSelect('departure.agency', 'agency');
  }
}
