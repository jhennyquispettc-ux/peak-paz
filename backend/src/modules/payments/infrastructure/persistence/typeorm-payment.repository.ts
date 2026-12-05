import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { PaymentRepository } from '../../application/ports/payment.repository.js';
import type {
  NewPayment,
  NewRefund,
  Payment,
  Refund,
} from '../../domain/payment.js';
import { PaymentStatus } from '../../domain/payments.enums.js';
import {
  toDomainPayment,
  toDomainRefund,
  toOrmPayment,
  toOrmRefund,
} from './payment.mapper.js';
import { Payment as PaymentOrm } from './payment.entity.js';
import { Refund as RefundOrm } from './refund.entity.js';

@Injectable()
export class TypeOrmPaymentRepository implements PaymentRepository {
  constructor(
    @InjectRepository(PaymentOrm)
    private readonly payments: Repository<PaymentOrm>,
  ) {}

  private repo(tx?: TransactionContext): Repository<PaymentOrm> {
    return (
      (tx as EntityManager | undefined)?.getRepository(PaymentOrm) ??
      this.payments
    );
  }

  async insert(data: NewPayment): Promise<Payment> {
    const saved = await this.payments.save(this.payments.create(data));
    return toDomainPayment(saved);
  }

  async save(payment: Payment, tx?: TransactionContext): Promise<Payment> {
    const saved = await this.repo(tx).save(toOrmPayment(payment));
    return toDomainPayment(saved);
  }

  async find(
    id: string,
    bookingId: string,
    tx?: TransactionContext,
  ): Promise<Payment | null> {
    const found = await this.repo(tx).findOne({ where: { id, bookingId } });
    return found ? toDomainPayment(found) : null;
  }

  async findByBooking(bookingId: string): Promise<Payment[]> {
    const found = await this.payments.find({
      where: { bookingId },
      order: { createdAt: 'DESC' },
    });
    return found.map(toDomainPayment);
  }

  async findCaptured(
    bookingId: string,
    tx: TransactionContext,
  ): Promise<Payment | null> {
    const found = await this.repo(tx).findOne({
      where: { bookingId, status: PaymentStatus.CAPTURED },
    });
    return found ? toDomainPayment(found) : null;
  }

  async voidPending(bookingId: string, tx?: TransactionContext): Promise<void> {
    await this.repo(tx).update(
      { bookingId, status: PaymentStatus.PENDING },
      { status: PaymentStatus.VOIDED },
    );
  }

  async insertRefund(data: NewRefund, tx: TransactionContext): Promise<Refund> {
    const repository = (tx as EntityManager).getRepository(RefundOrm);
    const saved = await repository.save(repository.create(data));
    return toDomainRefund(saved);
  }

  async saveRefund(refund: Refund, tx: TransactionContext): Promise<Refund> {
    const saved = await (tx as EntityManager)
      .getRepository(RefundOrm)
      .save(toOrmRefund(refund));
    return toDomainRefund(saved);
  }
}
