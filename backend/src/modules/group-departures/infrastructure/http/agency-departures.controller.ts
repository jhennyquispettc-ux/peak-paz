import {
  Body,
  Controller,
  Get,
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
import {
  AgencyDepartureDto,
  CreateDepartureDto,
  DepartureDto,
  ManualBookingDto,
} from './dto/departure.dto.js';
import { AgencyDeparturesService } from '../../application/agency-departures.service.js';

@ApiTags('Agencies / Departures')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ProblemDetailsDto })
@ApiForbiddenResponse({ type: ProblemDetailsDto })
@Roles(UserRole.AGENCY)
@Controller('agencies/me/departures')
export class AgencyDeparturesController {
  constructor(private readonly agencyDepartures: AgencyDeparturesService) {}

  @Post()
  @ApiOperation({ summary: 'Publicar una salida grupal' })
  @ApiCreatedResponse({ type: DepartureDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateDepartureDto,
  ): Promise<DepartureDto> {
    return DepartureDto.fromView(
      await this.agencyDepartures.create(user.id, dto),
    );
  }

  @Get()
  @ApiOperation({ summary: 'Salidas publicadas por la agencia' })
  @ApiOkResponse({ type: [DepartureDto] })
  async list(@CurrentUser() user: AuthenticatedUser): Promise<DepartureDto[]> {
    const departures = await this.agencyDepartures.listMine(user.id);
    return departures.map((departure) => DepartureDto.fromView(departure));
  }

  @Get(':id')
  @ApiOperation({ summary: 'Salida con la lista de inscritos' })
  @ApiOkResponse({ type: AgencyDepartureDto })
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  async getOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AgencyDepartureDto> {
    return AgencyDepartureDto.fromAgencyView(
      await this.agencyDepartures.getMine(user.id, id),
    );
  }

  @Post(':id/manual-bookings')
  @ApiOperation({
    summary:
      'Registrar personas que la agencia inscribió fuera de la plataforma',
  })
  @ApiCreatedResponse({ type: AgencyDepartureDto })
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  @ApiConflictResponse({ type: ProblemDetailsDto })
  async addManual(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ManualBookingDto,
  ): Promise<AgencyDepartureDto> {
    return AgencyDepartureDto.fromAgencyView(
      await this.agencyDepartures.addManualBooking(user.id, id, dto),
    );
  }
}
