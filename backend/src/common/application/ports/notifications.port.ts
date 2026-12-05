import type { TransactionContext } from '../unit-of-work.js';

export type NotificationKind =
  | 'BOOKING_REQUESTED'
  | 'BOOKING_ACCEPTED'
  | 'BOOKING_REJECTED'
  | 'BOOKING_CONFIRMED'
  | 'NEW_PAID_BOOKING'
  | 'BOOKING_CANCELLED'
  | 'DEPARTURE_CONFIRMED'
  | 'RECONFIRMATION_MISSED'
  | 'TOUR_CONFIRM_REMINDER'
  | 'RESCHEDULE_PROPOSED'
  | 'RESCHEDULE_ANSWERED'
  | 'CASE_OPENED'
  | 'DISPUTE_RESOLVED'
  | 'HELP_ATTENDED'
  | 'COMPLAINT_RECEIVED'
  | 'COMPLAINT_RESOLVED'
  | 'SANCTION_APPLIED'
  | 'REVIEW_RECEIVED'
  | 'INTERVIEW_SCHEDULED'
  | 'INTERVIEW_CANCELLED';

export type NotificationData = Record<string, string | number>;

export interface Notifications {
  notify(
    tx: TransactionContext,
    userId: string | null | undefined,
    kind: NotificationKind,
    data: NotificationData,
  ): Promise<void>;
  notifyAdmins(
    tx: TransactionContext,
    kind: NotificationKind,
    data: NotificationData,
  ): Promise<void>;
}

export const NOTIFICATIONS = Symbol('NOTIFICATIONS');
