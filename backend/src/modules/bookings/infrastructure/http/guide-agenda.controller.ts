import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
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
import { GuideAgendaDto, GuideAgendaQueryDto } from './dto/guide-agenda.dto.js';
import { GuideAgendaService } from '../../application/guide-agenda.service.js';

@ApiTags('Guides / Schedule')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ProblemDetailsDto })
@ApiForbiddenResponse({ type: ProblemDetailsDto })
@Roles(UserRole.GUIDE)
@Controller('guides/me/agenda')
export class GuideAgendaController {
  constructor(private readonly agenda: GuideAgendaService) {}

  @Get()
  @ApiOperation({
    summary:
      'Agenda del guía: horarios disponibles, compromisos y reservas de Peak Paz',
  })
  @ApiOkResponse({ type: GuideAgendaDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  async get(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: GuideAgendaQueryDto,
  ): Promise<GuideAgendaDto> {
    return GuideAgendaDto.fromAgenda(
      await this.agenda.get(user.id, query.from, query.to),
    );
  }
}
