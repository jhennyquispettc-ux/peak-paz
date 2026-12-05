import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type {
  AvailableDate,
  Commitment,
  NewCommitment,
  WeeklySlot,
} from '../../domain/guide-schedule.js';

export interface NewAvailableDate {
  guideProfileId: string;
  date: string;
  timeFrom: string;
  timeTo: string;
}

export interface NewWeeklySlot {
  guideProfileId: string;
  weekday: number;
  timeFrom: string;
  timeTo: string;
}

export interface GuideScheduleRepository {
  slotsOf(guideProfileId: string): Promise<WeeklySlot[]>;
  slotsByTime(guideProfileId: string): Promise<WeeklySlot[]>;
  replaceSlots(
    guideProfileId: string,
    slots: NewWeeklySlot[],
    tx: TransactionContext,
  ): Promise<void>;
  datesFrom(guideProfileId: string, fromDate: string): Promise<AvailableDate[]>;
  datesOn(guideProfileId: string, date: string): Promise<AvailableDate[]>;
  datesBetween(
    guideProfileId: string,
    from: string,
    to: string,
  ): Promise<AvailableDate[]>;
  insertDate(data: NewAvailableDate): Promise<AvailableDate>;
  deleteDate(id: string, guideProfileId: string): Promise<boolean>;
  commitmentsEndingAfter(
    guideProfileId: string,
    instant: Date,
  ): Promise<Commitment[]>;
  commitmentsBetween(
    guideProfileId: string,
    from: Date,
    until: Date,
  ): Promise<Commitment[]>;
  insertCommitment(data: NewCommitment): Promise<Commitment>;
  deleteCommitment(id: string, guideProfileId: string): Promise<boolean>;
}

export const GUIDE_SCHEDULE_REPOSITORY = Symbol('GUIDE_SCHEDULE_REPOSITORY');
