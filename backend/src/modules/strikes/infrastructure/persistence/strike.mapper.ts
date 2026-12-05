import { omit } from '../../../../common/infrastructure/omit.js';
import { mapRelation } from '../../../../common/infrastructure/reference-mappers.js';
import { toDomainBooking } from '../../../bookings/infrastructure/persistence/booking.mapper.js';
import { toDomainDeparture } from '../../../group-departures/infrastructure/persistence/group-departure.mapper.js';
import type { CancellationReview, Strike } from '../../domain/strike.js';
import { CancellationReview as CancellationReviewOrm } from './cancellation-review.entity.js';
import { Strike as StrikeOrm } from './strike.entity.js';

export function toDomainStrike(orm: StrikeOrm): Strike {
  const strike: Strike = omit(orm, ['booking', 'groupDeparture', 'assignedBy']);
  const booking = mapRelation(orm.booking, toDomainBooking);
  const groupDeparture = mapRelation(orm.groupDeparture, toDomainDeparture);
  if (booking !== undefined) strike.booking = booking;
  if (groupDeparture !== undefined) strike.groupDeparture = groupDeparture;
  return strike;
}

export function toDomainCancellationReview(
  orm: CancellationReviewOrm,
): CancellationReview {
  const review: CancellationReview = omit(orm, [
    'booking',
    'groupDeparture',
    'resolvedBy',
  ]);
  const booking = mapRelation(orm.booking, toDomainBooking);
  const groupDeparture = mapRelation(orm.groupDeparture, toDomainDeparture);
  if (booking !== undefined) review.booking = booking;
  if (groupDeparture !== undefined) review.groupDeparture = groupDeparture;
  return review;
}
