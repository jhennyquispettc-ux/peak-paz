import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { SanctionedProvider } from '../../../../common/domain/provider.js';
import { providerFilterSql } from '../../../../common/infrastructure/provider-filter-sql.js';
import type { ComplaintDeductions } from '../../application/ports/complaint-deductions.port.js';
import type { ComplaintDeduction } from '../../domain/strike.js';
import { Complaint as ComplaintOrm } from './complaint.entity.js';

@Injectable()
export class TypeOrmComplaintDeductions implements ComplaintDeductions {
  constructor(
    @InjectRepository(ComplaintOrm)
    private readonly complaints: Repository<ComplaintOrm>,
  ) {}

  async findUnsettledForUpdate(
    provider: SanctionedProvider,
    tx: TransactionContext,
  ): Promise<ComplaintDeduction[]> {
    const found = await (tx as EntityManager)
      .getRepository(ComplaintOrm)
      .createQueryBuilder('complaint')
      .innerJoin('complaint.booking', 'booking')
      .leftJoin('booking.groupDeparture', 'departure')
      .where(providerFilterSql(provider.kind), { providerId: provider.id })
      .andWhere('complaint.deductionAmount > complaint.deductionSettled')
      .orderBy('complaint.createdAt', 'ASC')
      .setLock('pessimistic_write', undefined, ['complaint'])
      .getMany();
    return found.map((complaint) => ({
      id: complaint.id,
      deductionAmount: complaint.deductionAmount,
      deductionSettled: complaint.deductionSettled,
      createdAt: complaint.createdAt,
    }));
  }

  async recordSettlement(
    id: string,
    deductionSettled: number,
    tx: TransactionContext,
  ): Promise<void> {
    await (tx as EntityManager)
      .getRepository(ComplaintOrm)
      .update({ id }, { deductionSettled });
  }

  async sumPending(provider: SanctionedProvider): Promise<number> {
    const row = await this.complaints
      .createQueryBuilder('complaint')
      .innerJoin('complaint.booking', 'booking')
      .leftJoin('booking.groupDeparture', 'departure')
      .select(
        'COALESCE(SUM(complaint.deductionAmount - complaint.deductionSettled), 0)',
        'total',
      )
      .where(providerFilterSql(provider.kind), { providerId: provider.id })
      .getRawOne<{ total: string }>();
    return Number(row?.total ?? 0);
  }
}
