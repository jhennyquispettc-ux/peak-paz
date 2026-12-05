import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { PaginationMetaDto } from '../../../../common/dto/pagination-meta.dto.js';
import { ProblemDetailsDto } from '../../../../common/dto/problem-details.dto.js';
import { PaginationQueryDto } from '../../../../common/dto/pagination-query.dto.js';
import { CurrentUser } from '../../../auth/infrastructure/http/decorators/current-user.decorator.js';
import { Public } from '../../../auth/infrastructure/http/decorators/public.decorator.js';
import { Roles } from '../../../auth/infrastructure/http/decorators/roles.decorator.js';
import type { AuthenticatedUser } from '../../../auth/domain/authenticated-user.js';
import { UserRole } from '../../../users/domain/users.enums.js';
import {
  AdminReviewDto,
  AdminReviewPageDto,
  AdminReviewQueryDto,
  CreateReviewDto,
  ReviewDto,
  ReviewPageDto,
  ReviewVisibilityDto,
} from './dto/review.dto.js';
import type { Page } from '../../../../common/domain/page.js';
import type { Review } from '../../domain/review.js';
import { ReviewsService } from '../../application/reviews.service.js';

@ApiTags('Reviews')
@ApiNotFoundResponse({ type: ProblemDetailsDto })
@Controller()
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Post('bookings/:id/review')
  @Roles(UserRole.TOURIST)
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      'Calificar un tour completado de 1 a 5, una sola vez y hasta 30 días después',
  })
  @ApiCreatedResponse({ type: ReviewDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  @ApiConflictResponse({ type: ProblemDetailsDto })
  @ApiUnauthorizedResponse({ type: ProblemDetailsDto })
  @ApiForbiddenResponse({ type: ProblemDetailsDto })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateReviewDto,
  ): Promise<ReviewDto> {
    return ReviewDto.fromReview(await this.reviews.create(user.id, id, dto));
  }

  @Get('bookings/:id/review')
  @Roles(UserRole.TOURIST)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Ver mi reseña de un tour' })
  @ApiOkResponse({ type: ReviewDto })
  @ApiUnauthorizedResponse({ type: ProblemDetailsDto })
  @ApiForbiddenResponse({ type: ProblemDetailsDto })
  async getMine(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ReviewDto> {
    return ReviewDto.fromReview(await this.reviews.getForTourist(user.id, id));
  }

  @Get('guides/:id/reviews')
  @Public()
  @ApiOperation({
    summary: 'Reseñas visibles de un guía, las más recientes primero',
  })
  @ApiOkResponse({ type: ReviewPageDto })
  async listForGuide(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: PaginationQueryDto,
  ): Promise<ReviewPageDto> {
    return this.publicPage(
      await this.reviews.listForGuide(id, {
        skip: query.skip,
        take: query.limit,
      }),
      query,
    );
  }

  @Get('agencies/:id/reviews')
  @Public()
  @ApiOperation({
    summary: 'Reseñas visibles de una agencia, las más recientes primero',
  })
  @ApiOkResponse({ type: ReviewPageDto })
  async listForAgency(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: PaginationQueryDto,
  ): Promise<ReviewPageDto> {
    return this.publicPage(
      await this.reviews.listForAgency(id, {
        skip: query.skip,
        take: query.limit,
      }),
      query,
    );
  }

  @Get('admin/reviews')
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Listar todas las reseñas, visibles u ocultas' })
  @ApiOkResponse({ type: AdminReviewPageDto })
  @ApiUnauthorizedResponse({ type: ProblemDetailsDto })
  @ApiForbiddenResponse({ type: ProblemDetailsDto })
  async listForAdmin(
    @Query() query: AdminReviewQueryDto,
  ): Promise<AdminReviewPageDto> {
    const page = await this.reviews.listForAdmin(
      { skip: query.skip, take: query.limit },
      query.hidden,
    );
    return {
      data: page.items.map((review) => AdminReviewDto.fromReview(review)),
      meta: PaginationMetaDto.of(query.page, query.limit, page.total),
    };
  }

  @Patch('admin/reviews/:id/visibility')
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      'Ocultar o volver a mostrar una reseña. El promedio del guía o la agencia se recalcula',
  })
  @ApiOkResponse({ type: AdminReviewDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  @ApiUnauthorizedResponse({ type: ProblemDetailsDto })
  @ApiForbiddenResponse({ type: ProblemDetailsDto })
  async setVisibility(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviewVisibilityDto,
  ): Promise<AdminReviewDto> {
    return AdminReviewDto.fromReview(
      await this.reviews.setVisibility(user.id, id, dto),
    );
  }

  private publicPage(
    page: Page<Review>,
    query: PaginationQueryDto,
  ): ReviewPageDto {
    return {
      data: page.items.map((review) => ReviewDto.fromReview(review)),
      meta: PaginationMetaDto.of(query.page, query.limit, page.total),
    };
  }
}
