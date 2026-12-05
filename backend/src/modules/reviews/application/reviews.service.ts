import { Inject, Injectable } from '@nestjs/common';
import {
  CLOCK,
  type Clock,
} from '../../../common/application/ports/clock.port.js';
import {
  NOTIFICATIONS,
  type Notifications,
} from '../../../common/application/ports/notifications.port.js';
import {
  PLATFORM_SETTINGS,
  type PlatformSettings,
} from '../../../common/application/ports/platform-settings.port.js';
import {
  UNIT_OF_WORK,
  type TransactionContext,
  type UnitOfWork,
} from '../../../common/application/unit-of-work.js';
import type { Page } from '../../../common/domain/page.js';
import {
  ProviderKind,
  type SanctionedProvider,
} from '../../../common/domain/provider.js';
import {
  BOOKING_REPOSITORY,
  type BookingRepository,
} from '../../bookings/application/ports/booking.repository.js';
import {
  bookingNotice,
  providerUserIdOf,
} from '../../bookings/domain/booking-rules.js';
import { bookingEndsAt } from '../../bookings/domain/booking-schedule.js';
import type { Booking } from '../../bookings/domain/booking.js';
import { BookingStatus } from '../../bookings/domain/bookings.enums.js';
import {
  BookingNotFoundError,
  InvalidBookingStatusError,
} from '../../bookings/domain/bookings.errors.js';
import type { Review } from '../domain/review.js';
import { canReview, roundRating } from '../domain/review-rules.js';
import {
  HiddenReasonRequiredError,
  ReviewAlreadyExistsError,
  ReviewNotFoundError,
  ReviewWindowClosedError,
} from '../domain/reviews.errors.js';
import {
  PROVIDER_RATINGS,
  type ProviderRatings,
} from './ports/provider-ratings.port.js';
import {
  REVIEW_REPOSITORY,
  type ReviewRepository,
} from './ports/review.repository.js';

export interface ReviewInput {
  rating: number;
  comment?: string;
}

export interface ReviewVisibilityInput {
  hidden: boolean;
  reason?: string;
}

export interface ReviewListing {
  skip: number;
  take: number;
}

@Injectable()
export class ReviewsService {
  constructor(
    @Inject(REVIEW_REPOSITORY) private readonly reviews: ReviewRepository,
    @Inject(BOOKING_REPOSITORY) private readonly bookings: BookingRepository,
    @Inject(PROVIDER_RATINGS) private readonly ratings: ProviderRatings,
    @Inject(PLATFORM_SETTINGS) private readonly settings: PlatformSettings,
    @Inject(NOTIFICATIONS) private readonly notices: Notifications,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async create(
    touristId: string,
    bookingId: string,
    input: ReviewInput,
  ): Promise<Review> {
    const windowDays = await this.settings.getNumber('REVIEW_WINDOW_DAYS');
    await this.unitOfWork.run(async (tx) => {
      await this.bookings.lockById(bookingId, tx);
      const booking = await this.bookings.findDetailById(bookingId, tx);
      if (!booking || booking.touristId !== touristId) {
        throw new BookingNotFoundError();
      }
      if (booking.status !== BookingStatus.COMPLETED) {
        throw new InvalidBookingStatusError(booking.status);
      }
      if (!canReview(this.clock.now(), bookingEndsAt(booking), windowDays)) {
        throw new ReviewWindowClosedError(windowDays);
      }
      if (await this.reviews.existsForBooking(booking.id, tx)) {
        throw new ReviewAlreadyExistsError();
      }
      await this.reviews.insert(
        {
          bookingId: booking.id,
          rating: input.rating,
          comment: input.comment ?? null,
        },
        tx,
      );
      await this.refreshRating(this.providerOf(booking), tx);
      await this.notices.notify(
        tx,
        providerUserIdOf(booking),
        'REVIEW_RECEIVED',
        bookingNotice(booking, { rating: input.rating }),
      );
    });
    return this.getForTourist(touristId, bookingId);
  }

  async getForTourist(touristId: string, bookingId: string): Promise<Review> {
    const review = await this.reviews.findByBooking(bookingId);
    if (!review || review.booking.touristId !== touristId) {
      throw new ReviewNotFoundError();
    }
    return review;
  }

  listForGuide(
    guideProfileId: string,
    listing: ReviewListing,
  ): Promise<Page<Review>> {
    return this.publicPage(
      { kind: ProviderKind.GUIDE, id: guideProfileId },
      listing,
    );
  }

  listForAgency(
    agencyId: string,
    listing: ReviewListing,
  ): Promise<Page<Review>> {
    return this.publicPage(
      { kind: ProviderKind.AGENCY, id: agencyId },
      listing,
    );
  }

  listForAdmin(
    listing: ReviewListing,
    hidden: boolean | undefined,
  ): Promise<Page<Review>> {
    return this.reviews.findPage({
      skip: listing.skip,
      take: listing.take,
      hidden,
    });
  }

  async setVisibility(
    adminId: string,
    id: string,
    input: ReviewVisibilityInput,
  ): Promise<Review> {
    if (input.hidden && !input.reason) throw new HiddenReasonRequiredError();
    await this.unitOfWork.run(async (tx) => {
      await this.reviews.lockById(id, tx);
      const review = await this.reviews.findById(id, tx);
      if (!review) throw new ReviewNotFoundError();
      await this.reviews.updateVisibility(
        id,
        {
          hiddenAt: input.hidden ? this.clock.now() : null,
          hiddenById: input.hidden ? adminId : null,
          hiddenReason: input.hidden ? input.reason! : null,
        },
        tx,
      );
      await this.refreshRating(this.providerOf(review.booking), tx);
    });
    return (await this.reviews.findById(id))!;
  }

  private publicPage(
    provider: SanctionedProvider,
    listing: ReviewListing,
  ): Promise<Page<Review>> {
    return this.reviews.findPage({
      skip: listing.skip,
      take: listing.take,
      provider,
      hidden: false,
    });
  }

  private async refreshRating(
    provider: SanctionedProvider,
    tx: TransactionContext,
  ): Promise<void> {
    const { average, count } = await this.reviews.ratingFor(provider, tx);
    await this.ratings.update(provider, roundRating(average), count, tx);
  }

  private providerOf(booking: Booking): SanctionedProvider {
    return booking.guideProfileId
      ? { kind: ProviderKind.GUIDE, id: booking.guideProfileId }
      : { kind: ProviderKind.AGENCY, id: booking.groupDeparture!.agencyId };
  }
}
