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
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ProblemDetailsDto } from '../../../../common/dto/problem-details.dto.js';
import { CurrentUser } from '../../../auth/infrastructure/http/decorators/current-user.decorator.js';
import { RequiresCurrentDocuments } from '../../../auth/infrastructure/http/decorators/requires-current-documents.decorator.js';
import { Roles } from '../../../auth/infrastructure/http/decorators/roles.decorator.js';
import type { AuthenticatedUser } from '../../../auth/domain/authenticated-user.js';
import { UserRole } from '../../../users/domain/users.enums.js';
import { BookingReasonDto } from './dto/booking-action.dto.js';
import { BookingQueryDto } from './dto/booking-query.dto.js';
import { BookingDto, BookingPageDto } from './dto/booking.dto.js';
import { GuideBookingsService } from '../../application/guide-bookings.service.js';

@ApiTags('Guides / Bookings')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ProblemDetailsDto })
@ApiForbiddenResponse({ type: ProblemDetailsDto })
@Roles(UserRole.GUIDE)
@Controller('guides/me/bookings')
export class GuideBookingsController {
  constructor(private readonly guideBookings: GuideBookingsService) {}

  @Get()
  @ApiOperation({ summary: 'Solicitudes y reservas del guía' })
  @ApiOkResponse({ type: BookingPageDto })
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: BookingQueryDto,
  ): Promise<BookingPageDto> {
    const page = await this.guideBookings.list(user.id, {
      skip: query.skip,
      take: query.limit,
      status: query.status,
    });
    return BookingPageDto.fromPage(page, query, true);
  }

  @Post(':id/accept')
  @RequiresCurrentDocuments()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Aceptar una solicitud. Abre el plazo de pago del turista',
  })
  @ApiOkResponse({ type: BookingDto })
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  @ApiConflictResponse({ type: ProblemDetailsDto })
  async accept(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<BookingDto> {
    return BookingDto.fromEntity(
      await this.guideBookings.accept(user.id, id),
      true,
    );
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rechazar una solicitud' })
  @ApiOkResponse({ type: BookingDto })
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  @ApiConflictResponse({ type: ProblemDetailsDto })
  async reject(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: BookingReasonDto,
  ): Promise<BookingDto> {
    return BookingDto.fromEntity(
      await this.guideBookings.reject(user.id, id, dto.reason),
      true,
    );
  }
}
