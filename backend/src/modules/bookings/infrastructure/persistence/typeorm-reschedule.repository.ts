import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { RescheduleRepository } from '../../application/ports/reschedule.repository.js';
import { RescheduleResponse } from '../../domain/bookings.enums.js';
import type { NewReschedule, Reschedule } from '../../domain/reschedule.js';
import { toDomainReschedule, toOrmReschedule } from './booking.mapper.js';
import { Reschedule as RescheduleOrm } from './reschedule.entity.js';

@Injectable()
export class TypeOrmRescheduleRepository implements RescheduleRepository {
  constructor(
    @InjectRepository(RescheduleOrm)
    private readonly reschedules: Repository<RescheduleOrm>,
  ) {}

  async insert(
    data: NewReschedule,
    tx: TransactionContext,
  ): Promise<Reschedule> {
    const repository = (tx as EntityManager).getRepository(RescheduleOrm);
    const saved = await repository.save(repository.create(data));
    return toDomainReschedule(saved);
  }

  async save(
    reschedule: Reschedule,
    tx: TransactionContext,
  ): Promise<Reschedule> {
    const saved = await (tx as EntityManager)
      .getRepository(RescheduleOrm)
      .save(toOrmReschedule(reschedule));
    return toDomainReschedule(saved);
  }

  hasPending(bookingId: string, tx: TransactionContext): Promise<boolean> {
    return (tx as EntityManager).getRepository(RescheduleOrm).exists({
      where: { bookingId, response: RescheduleResponse.PENDING },
    });
  }

  async lockForBooking(
    id: string,
    bookingId: string,
    tx: TransactionContext,
  ): Promise<Reschedule | null> {
    const found = await (tx as EntityManager)
      .getRepository(RescheduleOrm)
      .createQueryBuilder('reschedule')
      .where('reschedule.id = :id', { id })
      .andWhere('reschedule.bookingId = :bookingId', { bookingId })
      .setLock('pessimistic_write')
      .getOne();
    return found ? toDomainReschedule(found) : null;
  }

  async listForBooking(bookingId: string): Promise<Reschedule[]> {
    const found = await this.reschedules.find({
      where: { bookingId },
      order: { createdAt: 'DESC' },
    });
    return found.map(toDomainReschedule);
  }

  async expireDue(now: Date): Promise<number> {
    const result = await this.reschedules
      .createQueryBuilder()
      .update(RescheduleOrm)
      .set({ response: RescheduleResponse.EXPIRED, respondedAt: now })
      .where('response = :pending', { pending: RescheduleResponse.PENDING })
      .andWhere('respond_by <= :now', { now })
      .execute();
    return result.affected ?? 0;
  }
}
