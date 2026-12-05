import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { Page } from '../../../../common/domain/page.js';
import { omit } from '../../../../common/infrastructure/omit.js';
import { toDomainBooking } from '../../../bookings/infrastructure/persistence/booking.mapper.js';
import { Complaint as ComplaintOrm } from '../../../strikes/entities/complaint.entity.js';
import type { ComplaintStatus as StrikesComplaintStatus } from '../../../strikes/strikes.enums.js';
import { ComplaintsRepository } from '../../../strikes/repositories/complaints.repository.js';
import type { ComplaintRepository } from '../../application/ports/complaint.repository.js';
import type {
  Complaint,
  ComplaintPageFilters,
  NewComplaint,
} from '../../domain/complaint.js';

function toDomainComplaint(orm: ComplaintOrm): Complaint {
  return {
    ...omit(orm, ['booking', 'resolvedBy']),
    booking: toDomainBooking(orm.booking),
  } as Complaint;
}

@Injectable()
export class ComplaintRepositoryAdapter implements ComplaintRepository {
  constructor(private readonly complaints: ComplaintsRepository) {}

  async insert(data: NewComplaint, tx: TransactionContext): Promise<void> {
    await this.complaints.create(
      { ...data } as unknown as Partial<ComplaintOrm>,
      tx as EntityManager,
    );
  }

  async save(complaint: Complaint, tx: TransactionContext): Promise<void> {
    const orm = Object.assign(
      new ComplaintOrm(),
      omit(complaint, ['booking', 'createdAt']),
    );
    await this.complaints.save(orm, tx as EntityManager);
  }

  existsForBooking(
    bookingId: string,
    tx: TransactionContext,
  ): Promise<boolean> {
    return this.complaints.existsForBooking(bookingId, tx as EntityManager);
  }

  closeAsRefunded(
    bookingId: string,
    adminId: string,
    resolution: string,
    now: Date,
    tx: TransactionContext,
  ): Promise<void> {
    return this.complaints.closeAsRefunded(
      bookingId,
      adminId,
      resolution,
      now,
      tx as EntityManager,
    );
  }

  hasOpenForBooking(bookingId: string): Promise<boolean> {
    return this.complaints.hasOpenForBooking(bookingId);
  }

  openBookingIds(bookingIds: string[]): Promise<Set<string>> {
    return this.complaints.openBookingIds(bookingIds);
  }

  async findByBooking(bookingId: string): Promise<Complaint | null> {
    const found = await this.complaints.findByBooking(bookingId);
    return found ? toDomainComplaint(found) : null;
  }

  async findById(
    id: string,
    tx?: TransactionContext,
  ): Promise<Complaint | null> {
    const found = await this.complaints.findById(
      id,
      tx as EntityManager | undefined,
    );
    return found ? toDomainComplaint(found) : null;
  }

  lockById(id: string, tx: TransactionContext): Promise<void> {
    return this.complaints.lockById(id, tx as EntityManager);
  }

  async findPage(filters: ComplaintPageFilters): Promise<Page<Complaint>> {
    const [items, total] = await this.complaints.findPage({
      skip: filters.skip,
      take: filters.take,
      status: filters.status as unknown as StrikesComplaintStatus | undefined,
    });
    return { items: items.map(toDomainComplaint), total };
  }
}
