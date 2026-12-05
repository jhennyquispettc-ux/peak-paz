import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { Page } from '../../../../common/domain/page.js';
import { UserStatus } from '../../../users/domain/users.enums.js';
import type { BookingRepository } from '../../application/ports/booking.repository.js';
import {
  BLOCKING_BOOKING_STATUSES,
  SEAT_HOLDING_STATUSES,
} from '../../domain/booking-rules.js';
import type {
  Booking,
  BookingPageFilters,
  BusyWindow,
  NewBooking,
} from '../../domain/booking.js';
import { BookingStatus } from '../../domain/bookings.enums.js';
import {
  bookingEndsSql,
  bookingStartsSql,
  overlapsBusy,
} from './booking-sql.js';
import { toDomainBooking, toOrmBooking } from './booking.mapper.js';
import { Booking as BookingOrm } from './booking.entity.js';

@Injectable()
export class TypeOrmBookingRepository implements BookingRepository {
  constructor(
    @InjectRepository(BookingOrm)
    private readonly repository: Repository<BookingOrm>,
  ) {}

  private repo(tx?: TransactionContext): Repository<BookingOrm> {
    return (
      (tx as EntityManager | undefined)?.getRepository(BookingOrm) ??
      this.repository
    );
  }

  async insert(data: NewBooking, tx?: TransactionContext): Promise<Booking> {
    const repository = this.repo(tx);
    const saved = await repository.save(repository.create(data));
    return toDomainBooking(saved);
  }

  async save(booking: Booking, tx?: TransactionContext): Promise<Booking> {
    const saved = await this.repo(tx).save(toOrmBooking(booking));
    return toDomainBooking(saved);
  }

  async findDetailById(
    id: string,
    tx?: TransactionContext,
  ): Promise<Booking | null> {
    const found = await this.repo(tx).findOne({
      where: { id },
      relations: {
        route: true,
        guideProfile: { user: true },
        tourist: true,
        groupDeparture: { route: true, agency: true },
      },
    });
    return found ? toDomainBooking(found) : null;
  }

  async lockById(id: string, tx: TransactionContext): Promise<Booking | null> {
    const found = await (tx as EntityManager)
      .getRepository(BookingOrm)
      .createQueryBuilder('booking')
      .where('booking.id = :id', { id })
      .setLock('pessimistic_write')
      .getOne();
    return found ? toDomainBooking(found) : null;
  }

  existsOpenRequest(
    touristId: string,
    guideProfileId: string,
    tourDate: string,
  ): Promise<boolean> {
    return this.repository
      .createQueryBuilder('booking')
      .where('booking.touristId = :touristId', { touristId })
      .andWhere('booking.guideProfileId = :guideProfileId', { guideProfileId })
      .andWhere('booking.tourDate = :tourDate', { tourDate })
      .andWhere('booking.status IN (:...statuses)', {
        statuses: [BookingStatus.REQUESTED, BookingStatus.ACCEPTED],
      })
      .getExists();
  }

  hasBlockingOverlap(
    guideProfileId: string,
    busy: BusyWindow,
    tx: TransactionContext,
  ): Promise<boolean> {
    return (tx as EntityManager)
      .getRepository(BookingOrm)
      .createQueryBuilder('booking')
      .where('booking.guide_profile_id = :guideProfileId', { guideProfileId })
      .andWhere('booking.status IN (:...statuses)', {
        statuses: BLOCKING_BOOKING_STATUSES,
      })
      .andWhere(overlapsBusy('booking'), busy)
      .getExists();
  }

  async rejectOverlappingRequests(
    guideProfileId: string,
    busy: BusyWindow,
    exceptId: string,
    reason: string,
    tx: TransactionContext,
  ): Promise<number> {
    const result = await (tx as EntityManager)
      .createQueryBuilder()
      .update(BookingOrm)
      .set({ status: BookingStatus.REJECTED, cancellationReason: reason })
      .where('guide_profile_id = :guideProfileId', { guideProfileId })
      .andWhere('status = :requested', { requested: BookingStatus.REQUESTED })
      .andWhere('id <> :exceptId', { exceptId })
      .andWhere(overlapsBusy('bookings'), busy)
      .execute();
    return result.affected ?? 0;
  }

  async findInRange(
    guideProfileId: string,
    from: Date,
    until: Date,
  ): Promise<Booking[]> {
    const found = await this.repository
      .createQueryBuilder('booking')
      .innerJoinAndSelect('booking.route', 'route')
      .where('booking.guideProfileId = :guideProfileId', { guideProfileId })
      .andWhere('booking.status IN (:...statuses)', {
        statuses: [BookingStatus.REQUESTED, ...BLOCKING_BOOKING_STATUSES],
      })
      .andWhere(overlapsBusy('booking'), { busyFrom: from, busyUntil: until })
      .orderBy('booking.tourDate', 'ASC')
      .addOrderBy('booking.startTime', 'ASC')
      .getMany();
    return found.map(toDomainBooking);
  }

  findFinishedIds(
    now: Date,
    guideCutoff: Date,
    limit: number,
  ): Promise<string[]> {
    return this.repository
      .createQueryBuilder('booking')
      .select('booking.id', 'id')
      .where('booking.status IN (:...running)', {
        running: [BookingStatus.CONFIRMED, BookingStatus.IN_PROGRESS],
      })
      .andWhere(
        `((booking.guide_profile_id IS NULL AND ${bookingEndsSql('booking')} < :now)
          OR (booking.guide_profile_id IS NOT NULL AND ${bookingEndsSql('booking')} < :guideCutoff))`,
        { now, guideCutoff },
      )
      .andWhere(
        'NOT EXISTS (SELECT 1 FROM disputes dispute WHERE dispute.booking_id = booking.id)',
      )
      .orderBy('booking.tourDate', 'ASC')
      .limit(limit)
      .getRawMany<{ id: string }>()
      .then((rows) => rows.map((row) => row.id));
  }

  findOpenOfSuspendedGuidesIds(now: Date, limit: number): Promise<string[]> {
    return this.repository
      .createQueryBuilder('booking')
      .innerJoin('booking.guideProfile', 'guide')
      .innerJoin('guide.user', 'guideUser')
      .select('booking.id', 'id')
      .where('guideUser.status = :suspended', {
        suspended: UserStatus.SUSPENDED,
      })
      .andWhere('booking.status IN (:...open)', {
        open: [
          BookingStatus.REQUESTED,
          BookingStatus.ACCEPTED,
          BookingStatus.CONFIRMED,
        ],
      })
      .andWhere(`${bookingStartsSql('booking')} > :now`, { now })
      .orderBy('booking.tourDate', 'ASC')
      .limit(limit)
      .getRawMany<{ id: string }>()
      .then((rows) => rows.map((row) => row.id));
  }

  findMissedReconfirmationIds(
    now: Date,
    deadlineHours: number,
    limit: number,
  ): Promise<string[]> {
    return this.repository
      .createQueryBuilder('booking')
      .select('booking.id', 'id')
      .where('booking.status = :confirmed', {
        confirmed: BookingStatus.CONFIRMED,
      })
      .andWhere('booking.guide_profile_id IS NOT NULL')
      .andWhere('booking.reconfirmed_at IS NULL')
      .andWhere('booking.reconfirmation_alerted_at IS NULL')
      .andWhere(
        `${bookingStartsSql('booking')} - make_interval(hours => :deadlineHours) <= :now`,
        { deadlineHours, now },
      )
      .andWhere(`${bookingStartsSql('booking')} > :now`, { now })
      .limit(limit)
      .getRawMany<{ id: string }>()
      .then((rows) => rows.map((row) => row.id));
  }

  async expireOverdue(now: Date): Promise<number> {
    const result = await this.repository
      .createQueryBuilder()
      .update(BookingOrm)
      .set({ status: BookingStatus.EXPIRED })
      .where(
        `(status = :requested AND respond_by < :now)
          OR (status = :accepted AND pay_by < :now)`,
        {
          requested: BookingStatus.REQUESTED,
          accepted: BookingStatus.ACCEPTED,
          now,
        },
      )
      .execute();
    return result.affected ?? 0;
  }

  async findPage(filters: BookingPageFilters): Promise<Page<Booking>> {
    const query = this.repository
      .createQueryBuilder('booking')
      .leftJoinAndSelect('booking.route', 'route')
      .leftJoinAndSelect('booking.guideProfile', 'guide')
      .leftJoinAndSelect('guide.user', 'guideUser')
      .leftJoinAndSelect('booking.tourist', 'tourist')
      .leftJoinAndSelect('booking.groupDeparture', 'departure')
      .leftJoinAndSelect('departure.route', 'departureRoute')
      .leftJoinAndSelect('departure.agency', 'agency')
      .orderBy('booking.tourDate', 'ASC')
      .addOrderBy('booking.createdAt', 'DESC')
      .skip(filters.skip)
      .take(filters.take);

    if (filters.touristId) {
      query.andWhere('booking.touristId = :touristId', {
        touristId: filters.touristId,
      });
    }
    if (filters.guideProfileId) {
      query.andWhere('booking.guideProfileId = :guideProfileId', {
        guideProfileId: filters.guideProfileId,
      });
    }
    if (filters.status) {
      query.andWhere('booking.status = :status', { status: filters.status });
    }
    if (filters.type) {
      query.andWhere('booking.type = :type', { type: filters.type });
    }
    const [items, total] = await query.getManyAndCount();
    return { items: items.map(toDomainBooking), total };
  }

  async seatsTakenByDeparture(
    departureIds: string[],
    tx?: TransactionContext,
  ): Promise<Map<string, number>> {
    const seats = new Map(departureIds.map((id) => [id, 0]));
    if (departureIds.length === 0) return seats;
    const rows = await this.repo(tx)
      .createQueryBuilder('booking')
      .select('booking.groupDepartureId', 'id')
      .addSelect('COALESCE(SUM(booking.peopleCount), 0)', 'seats')
      .where('booking.groupDepartureId IN (:...ids)', { ids: departureIds })
      .andWhere('booking.status IN (:...statuses)', {
        statuses: SEAT_HOLDING_STATUSES,
      })
      .groupBy('booking.groupDepartureId')
      .getRawMany<{ id: string; seats: string }>();
    for (const row of rows) seats.set(row.id, Number(row.seats));
    return seats;
  }

  async findByDeparture(
    departureId: string,
    tx?: TransactionContext,
  ): Promise<Booking[]> {
    const found = await this.repo(tx).find({
      where: { groupDepartureId: departureId },
      relations: { tourist: true },
      order: { createdAt: 'ASC' },
    });
    return found.map(toDomainBooking);
  }

  existsSeatHolding(
    departureId: string,
    touristId: string,
    tx: TransactionContext,
  ): Promise<boolean> {
    return this.repo(tx).exists({
      where: SEAT_HOLDING_STATUSES.map((status) => ({
        groupDepartureId: departureId,
        touristId,
        status,
      })),
    });
  }
}
