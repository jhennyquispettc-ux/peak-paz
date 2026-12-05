import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { SensitiveRateLimit } from '../../../../common/security/rate-limits.js';
import {
  ApiBadGatewayResponse,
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
import {
  PaymentDto,
  StartedPaymentDto,
  StartPaymentDto,
} from './dto/payment.dto.js';
import { BookingPaymentsService } from '../../application/booking-payments.service.js';

@ApiTags('Payments')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ProblemDetailsDto })
@ApiForbiddenResponse({ type: ProblemDetailsDto })
@ApiNotFoundResponse({ type: ProblemDetailsDto })
@Controller('bookings/:bookingId/payments')
export class BookingPaymentsController {
  constructor(private readonly bookingPayments: BookingPaymentsService) {}

  @SensitiveRateLimit()
  @Post()
  @Roles(UserRole.TOURIST)
  @ApiOperation({
    summary:
      'Aceptar los términos y crear la orden de pago de una reserva aceptada',
  })
  @ApiCreatedResponse({ type: StartedPaymentDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  @ApiConflictResponse({ type: ProblemDetailsDto })
  @ApiBadGatewayResponse({ type: ProblemDetailsDto })
  async start(
    @CurrentUser() user: AuthenticatedUser,
    @Param('bookingId', ParseUUIDPipe) bookingId: string,
    @Body() _dto: StartPaymentDto,
    @Ip() ip: string,
  ): Promise<StartedPaymentDto> {
    const started = await this.bookingPayments.start(user.id, bookingId, ip);
    return Object.assign(PaymentDto.fromEntity(started), {
      approveUrl: started.approveUrl,
    });
  }

  @SensitiveRateLimit()
  @Post(':paymentId/capture')
  @Roles(UserRole.TOURIST)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Cobrar la orden aprobada por el turista y confirmar la reserva',
  })
  @ApiOkResponse({ type: PaymentDto })
  @ApiConflictResponse({ type: ProblemDetailsDto })
  @ApiBadGatewayResponse({ type: ProblemDetailsDto })
  async capture(
    @CurrentUser() user: AuthenticatedUser,
    @Param('bookingId', ParseUUIDPipe) bookingId: string,
    @Param('paymentId', ParseUUIDPipe) paymentId: string,
  ): Promise<PaymentDto> {
    return PaymentDto.fromEntity(
      await this.bookingPayments.capture(user.id, bookingId, paymentId),
    );
  }

  @Get()
  @ApiOperation({ summary: 'Pagos de una reserva (turista dueño o admin)' })
  @ApiOkResponse({ type: [PaymentDto] })
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Param('bookingId', ParseUUIDPipe) bookingId: string,
  ): Promise<PaymentDto[]> {
    const payments = await this.bookingPayments.listForBooking(user, bookingId);
    return payments.map((payment) => PaymentDto.fromEntity(payment));
  }
}
