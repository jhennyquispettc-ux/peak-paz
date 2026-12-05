import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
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
import { BookingDto } from './dto/booking.dto.js';
import { ProposeRescheduleDto, RescheduleDto } from './dto/reschedule.dto.js';
import { ReschedulesService } from '../../application/reschedules.service.js';

@ApiTags('Date changes')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ProblemDetailsDto })
@ApiForbiddenResponse({ type: ProblemDetailsDto })
@ApiNotFoundResponse({ type: ProblemDetailsDto })
@Controller()
export class ReschedulesController {
  constructor(private readonly reschedules: ReschedulesService) {}

  @Post('guides/me/bookings/:id/reschedules')
  @Roles(UserRole.GUIDE)
  @ApiOperation({
    summary:
      'Proponer otra fecha para una reserva pagada. Se mantiene la hora y el precio, y el turista acepta o rechaza',
  })
  @ApiCreatedResponse({ type: RescheduleDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  @ApiConflictResponse({ type: ProblemDetailsDto })
  async propose(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ProposeRescheduleDto,
  ): Promise<RescheduleDto> {
    return RescheduleDto.fromEntity(
      await this.reschedules.propose(user.id, id, dto),
    );
  }

  @Get('guides/me/bookings/:id/reschedules')
  @Roles(UserRole.GUIDE)
  @ApiOperation({ summary: 'Ver los cambios de fecha propuestos' })
  @ApiOkResponse({ type: [RescheduleDto] })
  async listForGuide(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<RescheduleDto[]> {
    const reschedules = await this.reschedules.listForGuide(user.id, id);
    return reschedules.map((item) => RescheduleDto.fromEntity(item));
  }

  @Get('bookings/:id/reschedules')
  @Roles(UserRole.TOURIST)
  @ApiOperation({ summary: 'Ver los cambios de fecha que propuso el guía' })
  @ApiOkResponse({ type: [RescheduleDto] })
  async listForTourist(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<RescheduleDto[]> {
    const reschedules = await this.reschedules.listForTourist(user.id, id);
    return reschedules.map((item) => RescheduleDto.fromEntity(item));
  }

  @Post('bookings/:id/reschedules/:rescheduleId/accept')
  @Roles(UserRole.TOURIST)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Aceptar la nueva fecha. La reserva se mueve y el guía debe volver a reconfirmar',
  })
  @ApiOkResponse({ type: BookingDto })
  @ApiConflictResponse({ type: ProblemDetailsDto })
  async accept(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('rescheduleId', ParseUUIDPipe) rescheduleId: string,
  ): Promise<BookingDto> {
    return BookingDto.fromEntity(
      await this.reschedules.accept(user.id, id, rescheduleId),
    );
  }
}
