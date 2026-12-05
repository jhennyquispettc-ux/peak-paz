import { Inject, Injectable } from '@nestjs/common';
import {
  CLOCK,
  type Clock,
} from '../../../common/application/ports/clock.port.js';
import {
  PLATFORM_SETTINGS,
  type PlatformSettings,
} from '../../../common/application/ports/platform-settings.port.js';
import {
  UNIT_OF_WORK,
  type UnitOfWork,
} from '../../../common/application/unit-of-work.js';
import {
  addDays,
  laPazInstant,
  todayInLaPaz,
  weekdayOf,
} from '../../../common/time/la-paz-time.js';
import {
  assertValidWindows,
  busyWindow,
  type AvailableWindow,
  type WeeklySlotInput,
} from '../domain/availability-rules.js';
import { AvailabilityMode } from '../domain/guides.enums.js';
import type { GuideProfile } from '../domain/guide-profile.js';
import type {
  AvailableDate,
  Commitment,
  GuideSchedule,
} from '../domain/guide-schedule.js';
import {
  AvailableDateNotFoundError,
  CommitmentNotFoundError,
  CommitmentOverlapsBookingError,
  DateInPastError,
  GuideNotFoundError,
  InvalidDateRangeError,
} from '../domain/guides.errors.js';
import {
  GUIDE_SCHEDULE_REPOSITORY,
  type GuideScheduleRepository,
} from './ports/guide-schedule.repository.js';
import {
  GUIDE_REPOSITORY,
  type GuideRepository,
} from './ports/guide.repository.js';

export interface AvailableDateInput {
  date: string;
  timeFrom: string;
  timeTo: string;
}

export interface CommitmentInput {
  title: string;
  dateFrom: string;
  timeFrom?: string;
  dateTo: string;
  timeTo?: string;
  notes?: string;
}

@Injectable()
export class GuideAvailabilityService {
  constructor(
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(PLATFORM_SETTINGS) private readonly settings: PlatformSettings,
    @Inject(GUIDE_REPOSITORY) private readonly guides: GuideRepository,
    @Inject(GUIDE_SCHEDULE_REPOSITORY)
    private readonly schedule: GuideScheduleRepository,
  ) {}

  async getSchedule(userId: string): Promise<GuideSchedule> {
    const profile = await this.findProfile(userId);
    const [slots, availableDates, commitments] = await Promise.all([
      this.schedule.slotsOf(profile.id),
      this.schedule.datesFrom(profile.id, todayInLaPaz(this.clock.now())),
      this.schedule.commitmentsEndingAfter(profile.id, this.clock.now()),
    ]);
    return {
      mode: profile.availabilityMode,
      slots,
      availableDates,
      commitments,
    };
  }

  async setMode(
    userId: string,
    mode: AvailabilityMode,
  ): Promise<GuideSchedule> {
    const profile = await this.findProfile(userId);
    await this.guides.save({ ...profile, availabilityMode: mode });
    return this.getSchedule(userId);
  }

  async setSlots(
    userId: string,
    slots: WeeklySlotInput[],
  ): Promise<GuideSchedule> {
    assertValidWindows(
      slots.map((slot) => ({
        timeFrom: slot.timeFrom,
        timeTo: slot.timeTo,
        group: slot.weekday,
      })),
    );
    const profile = await this.findProfile(userId);
    await this.unitOfWork.run((tx) =>
      this.schedule.replaceSlots(
        profile.id,
        slots.map((slot) => ({
          weekday: slot.weekday,
          timeFrom: slot.timeFrom,
          timeTo: slot.timeTo,
          guideProfileId: profile.id,
        })),
        tx,
      ),
    );
    return this.getSchedule(userId);
  }

  async addAvailableDate(
    userId: string,
    input: AvailableDateInput,
  ): Promise<AvailableDate> {
    if (input.date < todayInLaPaz(this.clock.now()))
      throw new DateInPastError();
    const profile = await this.findProfile(userId);
    const sameDay = await this.schedule.datesOn(profile.id, input.date);
    assertValidWindows(
      [...sameDay, input].map((window) => ({
        timeFrom: window.timeFrom.slice(0, 5),
        timeTo: window.timeTo.slice(0, 5),
        group: input.date,
      })),
    );
    return this.schedule.insertDate({
      guideProfileId: profile.id,
      date: input.date,
      timeFrom: input.timeFrom,
      timeTo: input.timeTo,
    });
  }

  async removeAvailableDate(userId: string, id: string): Promise<void> {
    const profile = await this.findProfile(userId);
    if (!(await this.schedule.deleteDate(id, profile.id))) {
      throw new AvailableDateNotFoundError();
    }
  }

  async addCommitment(
    userId: string,
    input: CommitmentInput,
  ): Promise<Commitment> {
    const startsAt = laPazInstant(input.dateFrom, input.timeFrom ?? '00:00');
    const endsAt = input.timeTo
      ? laPazInstant(input.dateTo, input.timeTo)
      : laPazInstant(addDays(input.dateTo, 1), '00:00');
    if (startsAt >= endsAt) throw new InvalidDateRangeError();
    if (endsAt <= this.clock.now()) {
      throw new DateInPastError('The commitment has already ended.');
    }
    const profile = await this.findProfile(userId);
    const buffer = await this.settings.getNumber('SCHEDULE_BUFFER_MIN');
    const busy = busyWindow({ startsAt, endsAt }, buffer);
    if (
      await this.guides.hasBlockingBooking(
        profile.id,
        busy.busyFrom,
        busy.busyUntil,
      )
    ) {
      throw new CommitmentOverlapsBookingError();
    }
    return this.schedule.insertCommitment({
      guideProfileId: profile.id,
      title: input.title,
      startsAt,
      endsAt,
      notes: input.notes ?? null,
    });
  }

  async removeCommitment(userId: string, id: string): Promise<void> {
    const profile = await this.findProfile(userId);
    if (!(await this.schedule.deleteCommitment(id, profile.id))) {
      throw new CommitmentNotFoundError();
    }
  }

  async windowsBetween(
    profile: GuideProfile,
    from: string,
    to: string,
  ): Promise<AvailableWindow[]> {
    if (profile.availabilityMode === AvailabilityMode.BY_DATE) {
      const dates = await this.schedule.datesBetween(profile.id, from, to);
      return dates.map((date) => ({
        date: date.date,
        timeFrom: date.timeFrom.slice(0, 5),
        timeTo: date.timeTo.slice(0, 5),
      }));
    }
    const slots = await this.schedule.slotsByTime(profile.id);
    const windows: AvailableWindow[] = [];
    for (let date = from; date <= to; date = addDays(date, 1)) {
      const weekday = weekdayOf(date);
      for (const slot of slots.filter((item) => item.weekday === weekday)) {
        windows.push({
          date,
          timeFrom: slot.timeFrom.slice(0, 5),
          timeTo: slot.timeTo.slice(0, 5),
        });
      }
    }
    return windows;
  }

  commitmentsBetween(
    profileId: string,
    from: Date,
    until: Date,
  ): Promise<Commitment[]> {
    return this.schedule.commitmentsBetween(profileId, from, until);
  }

  async findProfile(userId: string): Promise<GuideProfile> {
    const profile = await this.guides.findPlainByUserId(userId);
    if (!profile) throw new GuideNotFoundError();
    return profile;
  }
}
