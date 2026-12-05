import {
  Body,
  Controller,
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
import {
  DisputeDto,
  GuideStartDto,
  NoShowReportDto,
} from './dto/tour-check.dto.js';
import { TourChecksService } from '../../application/tour-checks.service.js';

@ApiTags('Tour checks')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ProblemDetailsDto })
@ApiForbiddenResponse({ type: ProblemDetailsDto })
@ApiNotFoundResponse({ type: ProblemDetailsDto })
@ApiConflictResponse({ type: ProblemDetailsDto })
@Controller()
export class TourChecksController {
  constructor(private readonly checks: TourChecksService) {}

  @Post('guides/me/bookings/:id/reconfirm')
  @Roles(UserRole.GUIDE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Reconfirmar que el guía irá al tour. Se abre 72 horas antes y vence 24 horas antes del inicio',
  })
  @ApiOkResponse({ type: BookingDto })
  async reconfirm(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<BookingDto> {
    return BookingDto.fromEntity(
      await this.checks.reconfirm(user.id, id),
      true,
    );
  }

  @Post('guides/me/bookings/:id/start')
  @Roles(UserRole.GUIDE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'El guía confirma el tour, con ubicación opcional, desde una hora antes hasta 24 horas después del final',
  })
  @ApiOkResponse({ type: BookingDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  async startByGuide(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: GuideStartDto,
  ): Promise<BookingDto> {
    return BookingDto.fromEntity(
      await this.checks.startByGuide(user.id, id, dto.latitude, dto.longitude),
      true,
    );
  }

  @Post('bookings/:id/start')
  @Roles(UserRole.TOURIST)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'El turista confirma que el tour empezó, desde una hora antes hasta 24 horas después del final',
  })
  @ApiOkResponse({ type: BookingDto })
  async startByTourist(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<BookingDto> {
    return BookingDto.fromEntity(
      await this.checks.startByTourist(user.id, id),
      false,
    );
  }

  @Post('bookings/:id/no-show')
  @Roles(UserRole.TOURIST)
  @ApiOperation({
    summary:
      'Reportar que el guía no llegó. Se puede después de 30 minutos de espera y abre una disputa',
  })
  @ApiCreatedResponse({ type: DisputeDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  async reportNoShow(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: NoShowReportDto,
  ): Promise<DisputeDto> {
    return DisputeDto.fromEntity(
      await this.checks.reportNoShow(user.id, id, dto.description),
    );
  }
}
