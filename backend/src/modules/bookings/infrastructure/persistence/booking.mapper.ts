import { omit } from '../../../../common/infrastructure/omit.js';
import {
  mapRelation,
  toGuideReference,
  toRouteReference,
  toUserReference,
} from '../../../../common/infrastructure/reference-mappers.js';
import { toDomainDeparture } from '../../../group-departures/infrastructure/persistence/group-departure.mapper.js';
import type { Booking } from '../../domain/booking.js';
import type { Dispute } from '../../domain/dispute.js';
import type { Reschedule } from '../../domain/reschedule.js';
import type { TourHelpRequest } from '../../domain/tour-help-request.js';
import { Booking as BookingOrm } from './booking.entity.js';
import { Dispute as DisputeOrm } from './dispute.entity.js';
import { Reschedule as RescheduleOrm } from './reschedule.entity.js';
import { TourHelpRequest as TourHelpRequestOrm } from './tour-help-request.entity.js';

export function toDomainBooking(orm: BookingOrm): Booking {
  const booking: Booking = omit(orm, [
    'tourist',
    'guideProfile',
    'groupDeparture',
    'route',
  ]);
  const tourist = mapRelation(orm.tourist, toUserReference);
  const guideProfile = mapRelation(orm.guideProfile, toGuideReference);
  const groupDeparture = mapRelation(orm.groupDeparture, toDomainDeparture);
  const route = mapRelation(orm.route, toRouteReference);
  if (tourist !== undefined) booking.tourist = tourist;
  if (guideProfile !== undefined) booking.guideProfile = guideProfile;
  if (groupDeparture !== undefined) booking.groupDeparture = groupDeparture;
  if (route !== undefined) booking.route = route;
  return booking;
}

export function toOrmBooking(booking: Booking): BookingOrm {
  return Object.assign(
    new BookingOrm(),
    omit(booking, [
      'tourist',
      'guideProfile',
      'groupDeparture',
      'route',
      'createdAt',
      'updatedAt',
    ]),
  );
}

export function toDomainDispute(orm: DisputeOrm): Dispute {
  const dispute: Dispute = omit(orm, ['booking', 'resolvedBy']);
  if (orm.booking) dispute.booking = toDomainBooking(orm.booking);
  return dispute;
}

export function toOrmDispute(dispute: Dispute): DisputeOrm {
  return Object.assign(
    new DisputeOrm(),
    omit(dispute, ['booking', 'createdAt']),
  );
}

export function toDomainReschedule(orm: RescheduleOrm): Reschedule {
  const reschedule: Reschedule = omit(orm, ['booking']);
  if (orm.booking) reschedule.booking = toDomainBooking(orm.booking);
  return reschedule;
}

export function toOrmReschedule(reschedule: Reschedule): RescheduleOrm {
  return Object.assign(
    new RescheduleOrm(),
    omit(reschedule, ['booking', 'createdAt']),
  );
}

export function toDomainTourHelp(orm: TourHelpRequestOrm): TourHelpRequest {
  const help: TourHelpRequest = omit(orm, ['booking', 'attendedBy']);
  if (orm.booking) help.booking = toDomainBooking(orm.booking);
  return help;
}

export function toOrmTourHelp(help: TourHelpRequest): TourHelpRequestOrm {
  return Object.assign(
    new TourHelpRequestOrm(),
    omit(help, ['booking', 'createdAt']),
  );
}
