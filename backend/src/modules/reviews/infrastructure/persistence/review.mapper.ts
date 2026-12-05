import { omit } from '../../../../common/infrastructure/omit.js';
import { toDomainBooking } from '../../../bookings/infrastructure/persistence/booking.mapper.js';
import type { Review } from '../../domain/review.js';
import { Review as ReviewOrm } from './review.entity.js';

export function toDomainReview(orm: ReviewOrm): Review {
  return {
    ...omit(orm, ['booking', 'hiddenBy']),
    booking: toDomainBooking(orm.booking),
  };
}
