import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, MoreThan, MoreThanOrEqual, Repository } from 'typeorm';
import { Between } from 'typeorm';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type {
  GuideScheduleRepository,
  NewAvailableDate,
  NewWeeklySlot,
} from '../../application/ports/guide-schedule.repository.js';
import type {
  AvailableDate,
  Commitment,
  NewCommitment,
  WeeklySlot,
} from '../../domain/guide-schedule.js';
import { GuideAvailability as GuideAvailabilityOrm } from './guide-availability.entity.js';
import { GuideAvailableDate as GuideAvailableDateOrm } from './guide-available-date.entity.js';
import { GuideCommitment as GuideCommitmentOrm } from './guide-commitment.entity.js';
import {
  toDomainAvailableDate,
  toDomainCommitment,
  toDomainSlot,
} from './guide.mapper.js';

@Injectable()
export class TypeOrmGuideScheduleRepository implements GuideScheduleRepository {
  constructor(
    @InjectRepository(GuideAvailabilityOrm)
    private readonly slots: Repository<GuideAvailabilityOrm>,
    @InjectRepository(GuideAvailableDateOrm)
    private readonly dates: Repository<GuideAvailableDateOrm>,
    @InjectRepository(GuideCommitmentOrm)
    private readonly commitments: Repository<GuideCommitmentOrm>,
  ) {}

  async slotsOf(guideProfileId: string): Promise<WeeklySlot[]> {
    const found = await this.slots.find({
      where: { guideProfileId },
      order: { weekday: 'ASC', timeFrom: 'ASC' },
    });
    return found.map(toDomainSlot);
  }

  async slotsByTime(guideProfileId: string): Promise<WeeklySlot[]> {
    const found = await this.slots.find({
      where: { guideProfileId },
      order: { timeFrom: 'ASC' },
    });
    return found.map(toDomainSlot);
  }

  async replaceSlots(
    guideProfileId: string,
    slots: NewWeeklySlot[],
    tx: TransactionContext,
  ): Promise<void> {
    const repository = (tx as EntityManager).getRepository(
      GuideAvailabilityOrm,
    );
    await repository.delete({ guideProfileId });
    if (slots.length > 0) await repository.insert(slots);
  }

  async datesFrom(
    guideProfileId: string,
    fromDate: string,
  ): Promise<AvailableDate[]> {
    const found = await this.dates.find({
      where: { guideProfileId, date: MoreThanOrEqual(fromDate) },
      order: { date: 'ASC', timeFrom: 'ASC' },
    });
    return found.map(toDomainAvailableDate);
  }

  async datesOn(
    guideProfileId: string,
    date: string,
  ): Promise<AvailableDate[]> {
    const found = await this.dates.find({ where: { guideProfileId, date } });
    return found.map(toDomainAvailableDate);
  }

  async datesBetween(
    guideProfileId: string,
    from: string,
    to: string,
  ): Promise<AvailableDate[]> {
    const found = await this.dates.find({
      where: { guideProfileId, date: Between(from, to) },
      order: { date: 'ASC', timeFrom: 'ASC' },
    });
    return found.map(toDomainAvailableDate);
  }

  async insertDate(data: NewAvailableDate): Promise<AvailableDate> {
    const saved = await this.dates.save(this.dates.create(data));
    return toDomainAvailableDate(saved);
  }

  async deleteDate(id: string, guideProfileId: string): Promise<boolean> {
    const result = await this.dates.delete({ id, guideProfileId });
    return Boolean(result.affected);
  }

  async commitmentsEndingAfter(
    guideProfileId: string,
    instant: Date,
  ): Promise<Commitment[]> {
    const found = await this.commitments.find({
      where: { guideProfileId, endsAt: MoreThan(instant) },
      order: { startsAt: 'ASC' },
    });
    return found.map(toDomainCommitment);
  }

  async commitmentsBetween(
    guideProfileId: string,
    from: Date,
    until: Date,
  ): Promise<Commitment[]> {
    const found = await this.commitments
      .createQueryBuilder('commitment')
      .where('commitment.guideProfileId = :guideProfileId', { guideProfileId })
      .andWhere('commitment.startsAt < :until', { until })
      .andWhere('commitment.endsAt > :from', { from })
      .orderBy('commitment.startsAt', 'ASC')
      .getMany();
    return found.map(toDomainCommitment);
  }

  async insertCommitment(data: NewCommitment): Promise<Commitment> {
    const saved = await this.commitments.save(this.commitments.create(data));
    return toDomainCommitment(saved);
  }

  async deleteCommitment(id: string, guideProfileId: string): Promise<boolean> {
    const result = await this.commitments.delete({ id, guideProfileId });
    return Boolean(result.affected);
  }
}
