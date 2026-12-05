import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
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
import { ProblemDetailsDto } from '../../../../common/dto/problem-details.dto.js';
import { CurrentUser } from '../../../auth/infrastructure/http/decorators/current-user.decorator.js';
import { Roles } from '../../../auth/infrastructure/http/decorators/roles.decorator.js';
import type { AuthenticatedUser } from '../../../auth/domain/authenticated-user.js';
import { UserRole } from '../../../users/domain/users.enums.js';
import { BookingQueryDto } from './dto/booking-query.dto.js';
import { BookingDto, BookingPageDto } from './dto/booking.dto.js';
import { CreateBookingDto } from './dto/create-booking.dto.js';
import { BookingRequestsService } from '../../application/booking-requests.service.js';

@ApiTags('Bookings')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ProblemDetailsDto })
@ApiForbiddenResponse({ type: ProblemDetailsDto })
@Controller('bookings')
export class BookingsController {
  constructor(private readonly requests: BookingRequestsService) {}

  @Post()
  @Roles(UserRole.TOURIST)
  @ApiOperation({ summary: 'Solicitar un guía particular para una ruta' })
  @ApiCreatedResponse({ type: BookingDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  @ApiConflictResponse({ type: ProblemDetailsDto })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateBookingDto,
  ): Promise<BookingDto> {
    return BookingDto.fromEntity(await this.requests.create(user.id, dto));
  }

  @Get('me')
  @Roles(UserRole.TOURIST)
  @ApiOperation({ summary: 'Reservas del turista' })
  @ApiOkResponse({ type: BookingPageDto })
  async listMine(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: BookingQueryDto,
  ): Promise<BookingPageDto> {
    const page = await this.requests.listMine(user.id, {
      skip: query.skip,
      take: query.limit,
      status: query.status,
    });
    return BookingPageDto.fromPage(page, query);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Ver una reserva (turista dueño, guía asignado o admin)',
  })
  @ApiOkResponse({ type: BookingDto })
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  async getOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<BookingDto> {
    const viewed = await this.requests.getForViewer(user, id);
    return BookingDto.fromEntity(viewed.booking, viewed.providerView);
  }
}
