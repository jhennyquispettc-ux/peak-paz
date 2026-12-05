import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ProblemDetailsDto } from '../../../../common/dto/problem-details.dto.js';
import { Roles } from '../../../auth/infrastructure/http/decorators/roles.decorator.js';
import { UserRole } from '../../../users/domain/users.enums.js';
import { AdminBookingQueryDto } from './dto/booking-query.dto.js';
import { BookingPageDto } from './dto/booking.dto.js';
import { AdminBookingsService } from '../../application/admin-bookings.service.js';

@ApiTags('Admin / Bookings')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ProblemDetailsDto })
@ApiForbiddenResponse({ type: ProblemDetailsDto })
@Roles(UserRole.ADMIN)
@Controller('admin/bookings')
export class AdminBookingsController {
  constructor(private readonly adminBookings: AdminBookingsService) {}

  @Get()
  @ApiOperation({ summary: 'Listar todas las reservas' })
  @ApiOkResponse({ type: BookingPageDto })
  async list(@Query() query: AdminBookingQueryDto): Promise<BookingPageDto> {
    const page = await this.adminBookings.list({
      skip: query.skip,
      take: query.limit,
      status: query.status,
      type: query.type,
    });
    return BookingPageDto.fromPage(page, query);
  }
}
