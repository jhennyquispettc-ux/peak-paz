import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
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
  AvailableDateDto,
  CreateAvailableDateDto,
} from './dto/available-date.dto.js';
import { CommitmentDto, CreateCommitmentDto } from './dto/commitment.dto.js';
import {
  GuideScheduleDto,
  SetAvailabilityModeDto,
} from './dto/guide-schedule.dto.js';
import { SetAvailabilityDto } from './dto/set-availability.dto.js';
import { GuideAvailabilityService } from '../../application/guide-availability.service.js';

@ApiTags('Guides / Schedule')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ProblemDetailsDto })
@ApiForbiddenResponse({ type: ProblemDetailsDto })
@Roles(UserRole.GUIDE)
@Controller('guides/me/schedule')
export class GuideAvailabilityController {
  constructor(private readonly availability: GuideAvailabilityService) {}

  @Get()
  @ApiOperation({
    summary: 'Modalidad, horarios semanales, fechas disponibles y compromisos',
  })
  @ApiOkResponse({ type: GuideScheduleDto })
  async getSchedule(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<GuideScheduleDto> {
    return GuideScheduleDto.fromDomain(
      await this.availability.getSchedule(user.id),
    );
  }

  @Put('mode')
  @ApiOperation({ summary: 'Elegir la modalidad semanal o por fecha' })
  @ApiOkResponse({ type: GuideScheduleDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  async setMode(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SetAvailabilityModeDto,
  ): Promise<GuideScheduleDto> {
    return GuideScheduleDto.fromDomain(
      await this.availability.setMode(user.id, dto.mode),
    );
  }

  @Put('slots')
  @ApiOperation({ summary: 'Reemplazar los horarios semanales' })
  @ApiOkResponse({ type: GuideScheduleDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  async setSlots(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SetAvailabilityDto,
  ): Promise<GuideScheduleDto> {
    return GuideScheduleDto.fromDomain(
      await this.availability.setSlots(user.id, dto.slots),
    );
  }

  @Post('available-dates')
  @ApiOperation({ summary: 'Agregar una fecha disponible con su horario' })
  @ApiCreatedResponse({ type: AvailableDateDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  async addAvailableDate(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateAvailableDateDto,
  ): Promise<AvailableDateDto> {
    return AvailableDateDto.fromDomain(
      await this.availability.addAvailableDate(user.id, dto),
    );
  }

  @Delete('available-dates/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Quitar una fecha disponible' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  removeAvailableDate(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.availability.removeAvailableDate(user.id, id);
  }

  @Post('commitments')
  @ApiOperation({
    summary:
      'Registrar un compromiso fuera de la plataforma (transfer, tour, vacaciones)',
  })
  @ApiCreatedResponse({ type: CommitmentDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  @ApiConflictResponse({ type: ProblemDetailsDto })
  async addCommitment(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateCommitmentDto,
  ): Promise<CommitmentDto> {
    return CommitmentDto.fromDomain(
      await this.availability.addCommitment(user.id, dto),
    );
  }

  @Delete('commitments/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Quitar un compromiso' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  removeCommitment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.availability.removeCommitment(user.id, id);
  }
}
