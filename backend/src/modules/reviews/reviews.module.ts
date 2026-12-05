import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AgenciesModule } from '../agencies/agencies.module.js';
import { BookingsModule } from '../bookings/bookings.module.js';
import { GuidesModule } from '../guides/guides.module.js';
import { PROVIDER_RATINGS } from './application/ports/provider-ratings.port.js';
import { REVIEW_REPOSITORY } from './application/ports/review.repository.js';
import { ReviewsService } from './application/reviews.service.js';
import { ProviderRatingsAdapter } from './infrastructure/adapters/provider-ratings.adapter.js';
import { ReviewsController } from './infrastructure/http/reviews.controller.js';
import { Review } from './infrastructure/persistence/review.entity.js';
import { TypeOrmReviewRepository } from './infrastructure/persistence/typeorm-review.repository.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Review]),
    BookingsModule,
    GuidesModule,
    AgenciesModule,
  ],
  controllers: [ReviewsController],
  providers: [
    { provide: REVIEW_REPOSITORY, useClass: TypeOrmReviewRepository },
    { provide: PROVIDER_RATINGS, useClass: ProviderRatingsAdapter },
    ReviewsService,
  ],
})
export class ReviewsModule {}
