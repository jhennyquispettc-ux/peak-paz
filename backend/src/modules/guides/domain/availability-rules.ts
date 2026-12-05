import { toMinutes } from '../../../common/time/la-paz-time.js';
import {
  InvalidTimeRangeError,
  OverlappingSlotsError,
} from './guides.errors.js';

export interface TimeWindow {
  timeFrom: string;
  timeTo: string;
}

export interface AvailableWindow {
  date: string;
  timeFrom: string;
  timeTo: string;
}

export interface WeeklySlotInput extends TimeWindow {
  weekday: number;
}

export function findWindowProblem(
  windows: (TimeWindow & { group: string | number })[],
): 'INVALID_TIME_RANGE' | 'OVERLAPPING_SLOTS' | null {
  if (windows.some((w) => toMinutes(w.timeFrom) >= toMinutes(w.timeTo))) {
    return 'INVALID_TIME_RANGE';
  }
  const groups = new Map<string | number, TimeWindow[]>();
  for (const window of windows) {
    groups.set(window.group, [...(groups.get(window.group) ?? []), window]);
  }
  for (const sameGroup of groups.values()) {
    const sorted = [...sameGroup].sort(
      (a, b) => toMinutes(a.timeFrom) - toMinutes(b.timeFrom),
    );
    for (let index = 1; index < sorted.length; index++) {
      if (
        toMinutes(sorted[index].timeFrom) < toMinutes(sorted[index - 1].timeTo)
      ) {
        return 'OVERLAPPING_SLOTS';
      }
    }
  }
  return null;
}

export function findSlotProblem(slots: WeeklySlotInput[]) {
  return findWindowProblem(
    slots.map((slot) => ({
      timeFrom: slot.timeFrom,
      timeTo: slot.timeTo,
      group: slot.weekday,
    })),
  );
}

export function assertValidWindows(
  windows: (TimeWindow & { group: string | number })[],
): void {
  const problem = findWindowProblem(windows);
  if (problem === 'INVALID_TIME_RANGE') throw new InvalidTimeRangeError();
  if (problem === 'OVERLAPPING_SLOTS') throw new OverlappingSlotsError();
}

export function busyWindow(
  interval: { startsAt: Date; endsAt: Date },
  bufferMinutes: number,
): { busyFrom: Date; busyUntil: Date } {
  return {
    busyFrom: new Date(interval.startsAt.getTime() - bufferMinutes * 60_000),
    busyUntil: new Date(interval.endsAt.getTime() + bufferMinutes * 60_000),
  };
}
