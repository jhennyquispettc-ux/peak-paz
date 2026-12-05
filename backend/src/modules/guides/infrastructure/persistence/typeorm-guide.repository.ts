import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { Page } from '../../../../common/domain/page.js';
import { VerificationStatus } from '../../../../common/enums/verification-status.enum.js';
import { todayInLaPaz } from '../../../../common/time/la-paz-time.js';
import { BookingStatus } from '../../../bookings/domain/bookings.enums.js';
import { UserStatus } from '../../../users/domain/users.enums.js';
import type {
  GuideAvailabilityFilters,
  GuidePageFilters,
  GuideRepository,
} from '../../application/ports/guide.repository.js';
import type {
  GuideDocument,
  GuideProfile,
  GuideProfileDetail,
  GuideWithDocuments,
  NewGuideProfile,
} from '../../domain/guide-profile.js';
import {
  AvailabilityMode,
  type GuideCredentialType,
} from '../../domain/guides.enums.js';
import { GuideProfile as GuideProfileOrm } from './guide-profile.entity.js';
import {
  toDomainGuide,
  toDomainGuideDocument,
  toDomainGuideDetail,
  toDomainGuideWithDocuments,
  toOrmGuide,
} from './guide.mapper.js';

const BLOCKING_BOOKING_STATUSES = [
  BookingStatus.ACCEPTED,
  BookingStatus.CONFIRMED,
  BookingStatus.IN_PROGRESS,
];

const VISIBLE_GUIDE_SQL =
  '(guide.hidden_until IS NULL OR guide.hidden_until <= now())';

const CURRENT_DOCUMENTS_SQL = `NOT EXISTS (
        SELECT 1 FROM unnest(ARRAY['NATIONAL_ID','GUIDE_CREDENTIAL','FIRST_AID']) AS required(type)
        WHERE NOT EXISTS (SELECT 1 FROM guide_documents document
          WHERE document.guide_profile_id = guide.id AND document.type::text = required.type
          AND (document.expires_at IS NULL OR document.expires_at >= :verificationToday)))`;

function bookingStartsSql(alias: string): string {
  return `((${alias}.tour_date + ${alias}.start_time) AT TIME ZONE 'America/La_Paz')`;
}

function bookingEndsSql(alias: string): string {
  return `COALESCE(${alias}.ends_at, ((${alias}.tour_date + 1)::timestamp AT TIME ZONE 'America/La_Paz'))`;
}

const PROFILE_RELATIONS = {
  user: true,
  documents: true,
  routes: { route: true },
};

@Injectable()
export class TypeOrmGuideRepository implements GuideRepository {
  constructor(
    @InjectRepository(GuideProfileOrm)
    private readonly repository: Repository<GuideProfileOrm>,
  ) {}

  private repo(tx?: TransactionContext): Repository<GuideProfileOrm> {
    return (
      (tx as EntityManager | undefined)?.getRepository(GuideProfileOrm) ??
      this.repository
    );
  }

  async findById(id: string): Promise<GuideProfileDetail | null> {
    const found = await this.repository.findOne({
      where: { id },
      relations: PROFILE_RELATIONS,
    });
    return found ? toDomainGuideDetail(found) : null;
  }

  async findByUserId(userId: string): Promise<GuideProfileDetail | null> {
    const found = await this.repository.findOne({
      where: { userId },
      relations: PROFILE_RELATIONS,
    });
    return found ? toDomainGuideDetail(found) : null;
  }

  async findPublicById(id: string): Promise<GuideProfileDetail | null> {
    const found = await this.repository
      .createQueryBuilder('guide')
      .innerJoinAndSelect('guide.user', 'user')
      .leftJoinAndSelect('guide.routes', 'guideRoute')
      .leftJoinAndSelect('guideRoute.route', 'route')
      .where('guide.id = :id', { id })
      .andWhere('guide.verificationStatus = :approved', {
        approved: VerificationStatus.APPROVED,
      })
      .andWhere('user.email_verified_at IS NOT NULL')
      .andWhere(CURRENT_DOCUMENTS_SQL, {
        verificationToday: todayInLaPaz(),
      })
      .andWhere('user.status = :active', { active: UserStatus.ACTIVE })
      .andWhere(VISIBLE_GUIDE_SQL)
      .getOne();
    return found ? toDomainGuideDetail(found) : null;
  }

  async findAvailableForRoute(
    filters: GuideAvailabilityFilters,
    tx?: TransactionContext,
  ): Promise<GuideWithDocuments[]> {
    const query = this.repo(tx)
      .createQueryBuilder('guide')
      .innerJoinAndSelect('guide.user', 'user')
      .innerJoin(
        'guide.routes',
        'guideRoute',
        'guideRoute.routeId = :routeId AND guideRoute.status = :routeApproved',
      )
      .where('guide.verificationStatus = :guideApproved')
      .andWhere('user.email_verified_at IS NOT NULL')
      .andWhere(CURRENT_DOCUMENTS_SQL, {
        verificationToday: todayInLaPaz(),
      })
      .andWhere('user.status = :active')
      .andWhere(VISIBLE_GUIDE_SQL)
      .setParameters({
        routeId: filters.routeId,
        guideApproved: VerificationStatus.APPROVED,
        routeApproved: VerificationStatus.APPROVED,
        active: UserStatus.ACTIVE,
      })
      .orderBy('guide.ratingAverage', 'DESC')
      .addOrderBy('guide.reviewsCount', 'DESC');

    if (filters.guideProfileId) {
      query.andWhere('guide.id = :guideProfileId', {
        guideProfileId: filters.guideProfileId,
      });
    }

    if (filters.slot) {
      query
        .andWhere(
          `((guide.availability_mode = :weeklyMode AND EXISTS (
              SELECT 1 FROM guide_availabilities slot
              WHERE slot.guide_profile_id = guide.id
                AND slot.weekday = :weekday
                AND slot.time_from <= :startTime
                AND slot.time_to > :startTime))
            OR (guide.availability_mode = :byDateMode AND EXISTS (
              SELECT 1 FROM guide_available_dates available
              WHERE available.guide_profile_id = guide.id
                AND available.date = :date
                AND available.time_from <= :startTime
                AND available.time_to > :startTime)))`,
        )
        .andWhere(
          `NOT EXISTS (SELECT 1 FROM guide_commitments commitment
            WHERE commitment.guide_profile_id = guide.id
              AND commitment.starts_at < :busyUntil
              AND commitment.ends_at > :busyFrom)`,
        )
        .andWhere(
          `NOT EXISTS (SELECT 1 FROM bookings booking
            WHERE booking.guide_profile_id = guide.id
              AND booking.status IN (:...blockingStatuses)
              AND ${bookingStartsSql('booking')} < :busyUntil
              AND ${bookingEndsSql('booking')} > :busyFrom)`,
        )
        .setParameters({
          date: filters.slot.date,
          weekday: filters.slot.weekday,
          startTime: filters.slot.startTime,
          busyFrom: filters.slot.busyFrom,
          busyUntil: filters.slot.busyUntil,
          weeklyMode: AvailabilityMode.WEEKLY,
          byDateMode: AvailabilityMode.BY_DATE,
          blockingStatuses: BLOCKING_BOOKING_STATUSES,
        });
    }

    const found = await query.getMany();
    return found.map(toDomainGuideWithDocuments);
  }

  async hasBlockingBooking(
    guideProfileId: string,
    busyFrom: Date,
    busyUntil: Date,
  ): Promise<boolean> {
    const rows: unknown[] = await this.repository.manager
      .createQueryBuilder()
      .select('1')
      .from('bookings', 'booking')
      .where('booking.guide_profile_id = :guideProfileId', { guideProfileId })
      .andWhere('booking.status IN (:...statuses)', {
        statuses: BLOCKING_BOOKING_STATUSES,
      })
      .andWhere(`${bookingStartsSql('booking')} < :busyUntil`, { busyUntil })
      .andWhere(`${bookingEndsSql('booking')} > :busyFrom`, { busyFrom })
      .limit(1)
      .getRawMany();
    return rows.length > 0;
  }

  async isBusy(
    guideProfileId: string,
    busyFrom: Date,
    busyUntil: Date,
    excludeBookingId: string,
    tx: TransactionContext,
  ): Promise<boolean> {
    const manager = tx as EntityManager;
    const rows: unknown[] = await manager
      .createQueryBuilder()
      .select('1')
      .from('bookings', 'booking')
      .where('booking.guide_profile_id = :guideProfileId', { guideProfileId })
      .andWhere('booking.id <> :excludeBookingId', { excludeBookingId })
      .andWhere('booking.status IN (:...statuses)', {
        statuses: BLOCKING_BOOKING_STATUSES,
      })
      .andWhere(`${bookingStartsSql('booking')} < :busyUntil`, { busyUntil })
      .andWhere(`${bookingEndsSql('booking')} > :busyFrom`, { busyFrom })
      .limit(1)
      .getRawMany();
    if (rows.length > 0) return true;
    return this.hasCommitmentOverlap(guideProfileId, busyFrom, busyUntil, tx);
  }

  async hasCommitmentOverlap(
    guideProfileId: string,
    busyFrom: Date,
    busyUntil: Date,
    tx: TransactionContext,
  ): Promise<boolean> {
    const commitments: unknown[] = await (tx as EntityManager)
      .createQueryBuilder()
      .select('1')
      .from('guide_commitments', 'commitment')
      .where('commitment.guide_profile_id = :guideProfileId', {
        guideProfileId,
      })
      .andWhere('commitment.starts_at < :busyUntil', { busyUntil })
      .andWhere('commitment.ends_at > :busyFrom', { busyFrom })
      .limit(1)
      .getRawMany();
    return commitments.length > 0;
  }

  async lockById(id: string, tx: TransactionContext): Promise<void> {
    await this.repo(tx)
      .createQueryBuilder('guide')
      .select('guide.id')
      .where('guide.id = :id', { id })
      .setLock('pessimistic_write')
      .getOne();
  }

  async lockByUserId(
    userId: string,
    tx: TransactionContext,
  ): Promise<GuideProfile | null> {
    const found = await this.repo(tx).findOne({
      where: { userId },
      lock: { mode: 'pessimistic_write' },
    });
    return found ? toDomainGuide(found) : null;
  }

  async lockWithDocumentsById(
    id: string,
    tx: TransactionContext,
  ): Promise<GuideWithDocuments | null> {
    const repository = this.repo(tx);
    const locked = await repository.findOne({
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
    if (!locked) return null;
    const found = await repository.findOneOrFail({
      where: { id },
      relations: { user: true, documents: true },
    });
    return toDomainGuideWithDocuments(found);
  }

  async lockWithDocumentsByUserId(
    userId: string,
    tx: TransactionContext,
  ): Promise<GuideWithDocuments | null> {
    const repository = this.repo(tx);
    const locked = await repository.findOne({
      where: { userId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!locked) return null;
    const found = await repository.findOneOrFail({
      where: { userId },
      relations: { user: true, documents: true },
    });
    return toDomainGuideWithDocuments(found);
  }

  async findWithDocumentsByUserId(
    userId: string,
  ): Promise<(GuideProfile & { documents: GuideDocument[] }) | null> {
    const found = await this.repository.findOne({
      where: { userId },
      relations: { documents: true },
    });
    if (!found) return null;
    return {
      ...toDomainGuide(found),
      documents: (found.documents ?? []).map(toDomainGuideDocument),
    };
  }

  async findPlainByUserId(userId: string): Promise<GuideProfile | null> {
    const found = await this.repository.findOne({ where: { userId } });
    return found ? toDomainGuide(found) : null;
  }

  async findPlainById(
    id: string,
    tx?: TransactionContext,
  ): Promise<GuideProfile | null> {
    const found = await this.repo(tx).findOne({ where: { id } });
    return found ? toDomainGuide(found) : null;
  }

  async updateRating(
    id: string,
    ratingAverage: number,
    reviewsCount: number,
    tx: TransactionContext,
  ): Promise<void> {
    await this.repo(tx).update({ id }, { ratingAverage, reviewsCount });
  }

  async hideUntil(
    id: string,
    until: Date,
    tx: TransactionContext,
  ): Promise<void> {
    await this.repo(tx).update({ id }, { hiddenUntil: until });
  }

  async resetApprovalIfApproved(
    id: string,
    tx: TransactionContext,
  ): Promise<void> {
    await this.repo(tx)
      .createQueryBuilder()
      .update()
      .set({
        verificationStatus: VerificationStatus.PENDING,
        verifiedAt: null,
        verifiedById: null,
        rejectionReason: null,
      })
      .where('id = :id AND verification_status = :status', {
        id,
        status: VerificationStatus.APPROVED,
      })
      .execute();
  }

  async setCredentialType(
    id: string,
    credentialType: GuideCredentialType,
    tx: TransactionContext,
  ): Promise<void> {
    await this.repo(tx).update({ id }, { credentialType });
  }

  async insert(
    data: NewGuideProfile,
    tx: TransactionContext,
  ): Promise<GuideProfile> {
    const repository = this.repo(tx);
    const saved = await repository.save(repository.create(data));
    return toDomainGuide(saved);
  }

  async save(
    profile: GuideProfile,
    tx?: TransactionContext,
  ): Promise<GuideProfile> {
    const saved = await this.repo(tx).save(toOrmGuide(profile));
    return toDomainGuide(saved);
  }

  async findPage(filters: GuidePageFilters): Promise<Page<GuideWithDocuments>> {
    const query = this.repository
      .createQueryBuilder('guide')
      .innerJoinAndSelect('guide.user', 'user')
      .leftJoinAndSelect('guide.documents', 'document')
      .orderBy('guide.createdAt', 'ASC')
      .skip(filters.skip)
      .take(filters.take);

    if (filters.status) {
      query.andWhere('guide.verificationStatus = :status', {
        status: filters.status,
      });
    }
    if (filters.search) {
      query.andWhere(
        '(user.email ILIKE :search OR user.firstName ILIKE :search OR user.lastName ILIKE :search)',
        { search: `%${filters.search}%` },
      );
    }

    const [items, total] = await query.getManyAndCount();
    return { items: items.map(toDomainGuideWithDocuments), total };
  }
}
