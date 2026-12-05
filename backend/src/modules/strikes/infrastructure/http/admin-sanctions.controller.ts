import { ApiFileResponse } from '../../../../common/swagger/api-file-response.decorator.js';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  StreamableFile,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { PaginationMetaDto } from '../../../../common/dto/pagination-meta.dto.js';
import { ProblemDetailsDto } from '../../../../common/dto/problem-details.dto.js';
import { CurrentUser } from '../../../auth/infrastructure/http/decorators/current-user.decorator.js';
import { Roles } from '../../../auth/infrastructure/http/decorators/roles.decorator.js';
import type { AuthenticatedUser } from '../../../auth/domain/authenticated-user.js';
import { UserRole } from '../../../users/domain/users.enums.js';
import {
  CancellationResolutionDto,
  CancellationReviewDetailDto,
  CancellationReviewDto,
  CancellationReviewPageDto,
  CancellationReviewQueryDto,
  ResolveCancellationDto,
} from './dto/cancellation-review.dto.js';
import { StrikeDto, StrikePageDto, StrikeQueryDto } from './dto/strike.dto.js';
import { CancellationReviewsService } from '../../application/cancellation-reviews.service.js';
import { StrikesService } from '../../application/strikes.service.js';

@ApiTags('Admin / Sanctions')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ProblemDetailsDto })
@ApiForbiddenResponse({ type: ProblemDetailsDto })
@Roles(UserRole.ADMIN)
@Controller('admin')
export class AdminSanctionsController {
  constructor(
    private readonly reviews: CancellationReviewsService,
    private readonly strikes: StrikesService,
  ) {}

  @Get('cancellation-reviews')
  @ApiOperation({
    summary:
      'Listar las cancelaciones de guías para revisar, las más antiguas primero',
  })
  @ApiOkResponse({ type: CancellationReviewPageDto })
  async listReviews(
    @Query() query: CancellationReviewQueryDto,
  ): Promise<CancellationReviewPageDto> {
    const page = await this.reviews.list({
      skip: query.skip,
      take: query.limit,
      status: query.status,
    });
    return {
      data: page.items.map((review) =>
        CancellationReviewDto.fromReview(review),
      ),
      meta: PaginationMetaDto.of(query.page, query.limit, page.total),
    };
  }

  @Get('cancellation-reviews/:id')
  @ApiOperation({
    summary: 'Ver una cancelación con los strikes activos que ya tiene el guía',
  })
  @ApiOkResponse({ type: CancellationReviewDetailDto })
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  async getReview(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CancellationReviewDetailDto> {
    return CancellationReviewDetailDto.fromDetail(await this.reviews.get(id));
  }

  @Get('cancellation-reviews/:id/evidence')
  @ApiOperation({ summary: 'Ver el justificante que adjuntó el guía' })
  @ApiFileResponse()
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  async downloadEvidence(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<StreamableFile> {
    const file = await this.reviews.openEvidence(id);
    return new StreamableFile(file.stream, { type: file.mimetype });
  }

  @Post('cancellation-reviews/:id/resolve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Decidir la sanción: sin sanción, strike, o strike con multa descontada de la próxima liquidación',
  })
  @ApiOkResponse({ type: CancellationResolutionDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  @ApiConflictResponse({ type: ProblemDetailsDto })
  async resolve(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResolveCancellationDto,
  ): Promise<CancellationResolutionDto> {
    return CancellationResolutionDto.fromResolution(
      await this.reviews.resolve(user.id, id, dto),
    );
  }

  @Get('strikes')
  @ApiOperation({ summary: 'Listar strikes, por guía o por estado' })
  @ApiOkResponse({ type: StrikePageDto })
  async listStrikes(@Query() query: StrikeQueryDto): Promise<StrikePageDto> {
    const page = await this.strikes.list({
      skip: query.skip,
      take: query.limit,
      status: query.status,
      guideProfileId: query.guideProfileId,
      agencyId: query.agencyId,
    });
    return {
      data: page.items.map((strike) => StrikeDto.fromStrike(strike)),
      meta: PaginationMetaDto.of(query.page, query.limit, page.total),
    };
  }

  @Post('strikes/:id/revert')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Anular un strike activo. No levanta el ocultamiento ni la suspensión ya aplicados',
  })
  @ApiOkResponse({ type: StrikeDto })
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  @ApiConflictResponse({ type: ProblemDetailsDto })
  async revert(@Param('id', ParseUUIDPipe) id: string): Promise<StrikeDto> {
    return StrikeDto.fromStrike(await this.strikes.revert(id));
  }
}
