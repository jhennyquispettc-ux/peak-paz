import { NotificationsService } from '../../notifications/services/notifications.service.js';
import { NotificationType } from '../../notifications/notifications.enums.js';
import { Inject, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { PaginationMetaDto } from '../../../common/dto/pagination-meta.dto.js';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto.js';
import {
  AGENCY_REPOSITORY,
  type AgencyRepository,
} from '../../agencies/application/ports/agency.repository.js';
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
import {
  GUIDE_REPOSITORY,
  type GuideRepository,
} from '../../guides/application/ports/guide.repository.js';
import { SettingsService } from '../../settings/application/settings.service.js';
import { SettingKey } from '../../settings/domain/setting-keys.js';
import { ProviderKind, SanctionedProvider } from '../../strikes/sanctions.js';
import {
  AdminReviewDto,
  AdminReviewPageDto,
  AdminReviewQueryDto,
  CreateReviewDto,
  ReviewDto,
  ReviewPageDto,
  ReviewVisibilityDto,
} from '../dto/review.dto.js';
import {
  HiddenReasonRequiredException,
  ReviewAlreadyExistsException,
  ReviewNotFoundException,
  ReviewWindowClosedException,
} from '../exceptions/reviews.exceptions.js';
import { ReviewsRepository } from '../repositories/reviews.repository.js';
import { canReview, roundRating } from '../review-rules.js';

@Injectable()
export class ReviewsService {
  constructor(
    private readonly reviews: ReviewsRepository,
    @Inject(BOOKING_REPOSITORY) private readonly bookings: BookingRepository,
    @Inject(GUIDE_REPOSITORY) private readonly guides: GuideRepository,
    @Inject(AGENCY_REPOSITORY) private readonly agencies: AgencyRepository,
    private readonly settings: SettingsService,
    private readonly notices: NotificationsService,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  async create(
    touristId: string,
    bookingId: string,
    dto: CreateReviewDto,
  ): Promise<ReviewDto> {
    const windowDays = await this.settings.getNumber(
      SettingKey.REVIEW_WINDOW_DAYS,
    );
    await this.dataSource.transaction(async (manager) => {
      await this.bookings.lockById(bookingId, manager);
      const booking = await this.bookings.findDetailById(bookingId, manager);
      if (!booking || booking.touristId !== touristId) {
        throw new BookingNotFoundError();
      }
      if (booking.status !== BookingStatus.COMPLETED) {
        throw new InvalidBookingStatusError(booking.status);
      }
      if (!canReview(new Date(), bookingEndsAt(booking), windowDays)) {
        throw new ReviewWindowClosedException(windowDays);
      }
      if (await this.reviews.existsForBooking(booking.id, manager)) {
        throw new ReviewAlreadyExistsException();
      }
      await this.reviews.create(
        {
          bookingId: booking.id,
          rating: dto.rating,
          comment: dto.comment ?? null,
        },
        manager,
      );
      await this.refreshRating(this.providerOf(booking), manager);
      await this.notices.notify(
        manager,
        providerUserIdOf(booking),
        NotificationType.REVIEW_RECEIVED,
        bookingNotice(booking, { rating: dto.rating }),
      );
    });
    return this.getForTourist(touristId, bookingId);
  }

  async getForTourist(
    touristId: string,
    bookingId: string,
  ): Promise<ReviewDto> {
    const review = await this.reviews.findByBooking(bookingId);
    if (!review || review.booking.touristId !== touristId) {
      throw new ReviewNotFoundException();
    }
    return ReviewDto.fromEntity(review);
  }

  listForGuide(
    guideProfileId: string,
    query: PaginationQueryDto,
  ): Promise<ReviewPageDto> {
    return this.publicPage(
      { kind: ProviderKind.GUIDE, id: guideProfileId },
      query,
    );
  }

  listForAgency(
    agencyId: string,
    query: PaginationQueryDto,
  ): Promise<ReviewPageDto> {
    return this.publicPage({ kind: ProviderKind.AGENCY, id: agencyId }, query);
  }

  async listForAdmin(query: AdminReviewQueryDto): Promise<AdminReviewPageDto> {
    const [reviews, total] = await this.reviews.findPage({
      skip: query.skip,
      take: query.limit,
      hidden: query.hidden,
    });
    return {
      data: reviews.map((review) => AdminReviewDto.fromReview(review)),
      meta: PaginationMetaDto.of(query.page, query.limit, total),
    };
  }

  async setVisibility(
    adminId: string,
    id: string,
    dto: ReviewVisibilityDto,
  ): Promise<AdminReviewDto> {
    if (dto.hidden && !dto.reason) throw new HiddenReasonRequiredException();
    await this.dataSource.transaction(async (manager) => {
      await this.reviews.lockById(id, manager);
      const review = await this.reviews.findById(id, manager);
      if (!review) throw new ReviewNotFoundException();
      review.hiddenAt = dto.hidden ? new Date() : null;
      review.hiddenById = dto.hidden ? adminId : null;
      review.hiddenReason = dto.hidden ? dto.reason! : null;
      await this.reviews.save(review, manager);
      await this.refreshRating(this.providerOf(review.booking), manager);
    });
    const review = await this.reviews.findById(id);
    return AdminReviewDto.fromReview(review!);
  }

  private async publicPage(
    provider: SanctionedProvider,
    query: PaginationQueryDto,
  ): Promise<ReviewPageDto> {
    const [reviews, total] = await this.reviews.findPage({
      skip: query.skip,
      take: query.limit,
      provider,
      hidden: false,
    });
    return {
      data: reviews.map((review) => ReviewDto.fromEntity(review)),
      meta: PaginationMetaDto.of(query.page, query.limit, total),
    };
  }

  private async refreshRating(
    provider: SanctionedProvider,
    manager: EntityManager,
  ): Promise<void> {
    const { average, count } = await this.reviews.ratingFor(provider, manager);
    const rating = roundRating(average);
    if (provider.kind === ProviderKind.GUIDE) {
      await this.guides.updateRating(provider.id, rating, count, manager);
    } else {
      await this.agencies.updateRating(provider.id, rating, count, manager);
    }
  }

  private providerOf(booking: Booking): SanctionedProvider {
    return booking.guideProfileId
      ? { kind: ProviderKind.GUIDE, id: booking.guideProfileId }
      : { kind: ProviderKind.AGENCY, id: booking.groupDeparture!.agencyId };
  }
}
