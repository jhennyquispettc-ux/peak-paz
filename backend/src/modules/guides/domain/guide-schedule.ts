import type { AvailableWindow } from './availability-rules.js';
import type { AvailabilityMode } from './guides.enums.js';

export interface WeeklySlot {
  id: string;
  guideProfileId: string;
  weekday: number;
  timeFrom: string;
  timeTo: string;
}

export interface AvailableDate {
  id: string;
  guideProfileId: string;
  date: string;
  timeFrom: string;
  timeTo: string;
}

export interface Commitment {
  id: string;
  guideProfileId: string;
  title: string;
  startsAt: Date;
  endsAt: Date;
  notes: string | null;
  createdAt: Date;
}

export interface GuideSchedule {
  mode: AvailabilityMode;
  slots: WeeklySlot[];
  availableDates: AvailableDate[];
  commitments: Commitment[];
}

export interface NewCommitment {
  guideProfileId: string;
  title: string;
  startsAt: Date;
  endsAt: Date;
  notes: string | null;
}

export interface GuideAgendaSlice {
  guideProfileId: string;
  mode: string;
  windows: AvailableWindow[];
  commitments: {
    id: string;
    title: string;
    startsAt: Date;
    endsAt: Date;
    notes: string | null;
  }[];
}
