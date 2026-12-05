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
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { PaginationMetaDto } from '../../../../common/dto/pagination-meta.dto.js';
import { ProblemDetailsDto } from '../../../../common/dto/problem-details.dto.js';
import { CurrentUser } from '../../../auth/infrastructure/http/decorators/current-user.decorator.js';
import { Public } from '../../../auth/infrastructure/http/decorators/public.decorator.js';
import { Roles } from '../../../auth/infrastructure/http/decorators/roles.decorator.js';
import type { AuthenticatedUser } from '../../../auth/domain/authenticated-user.js';
import { BookingDto } from '../../../bookings/infrastructure/http/dto/booking.dto.js';
import { UserRole } from '../../../users/domain/users.enums.js';
import {
  DepartureDto,
  DeparturePageDto,
  DepartureQueryDto,
  JoinDepartureDto,
} from './dto/departure.dto.js';
import { DeparturesService } from '../../application/departures.service.js';

@ApiTags('Group departures')
@Controller('departures')
export class DeparturesController {
  constructor(private readonly departures: DeparturesService) {}

  @Get()
  @Public()
  @ApiOperation({ summary: 'Salidas grupales abiertas a inscripción' })
  @ApiOkResponse({ type: DeparturePageDto })
  async list(@Query() query: DepartureQueryDto): Promise<DeparturePageDto> {
    const page = await this.departures.listOpen({
      skip: query.skip,
      take: query.limit,
      routeSlug: query.routeSlug,
    });
    return {
      data: page.items.map((departure) => DepartureDto.fromView(departure)),
      meta: PaginationMetaDto.of(query.page, query.limit, page.total),
    };
  }

  @Get(':id')
  @Public()
  @ApiOperation({ summary: 'Detalle de una salida grupal' })
  @ApiOkResponse({ type: DepartureDto })
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  async getOne(@Param('id', ParseUUIDPipe) id: string): Promise<DepartureDto> {
    return DepartureDto.fromView(await this.departures.getById(id));
  }

  @Post(':id/bookings')
  @Roles(UserRole.TOURIST)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Inscribirse en una salida grupal. Abre el plazo de pago',
  })
  @ApiCreatedResponse({ type: BookingDto })
  @ApiForbiddenResponse({ type: ProblemDetailsDto })
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  @ApiConflictResponse({ type: ProblemDetailsDto })
  async join(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: JoinDepartureDto,
  ): Promise<BookingDto> {
    return BookingDto.fromEntity(
      await this.departures.join(user.id, id, dto.peopleCount),
    );
  }
}
