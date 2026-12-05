import { Controller, Get } from '@nestjs/common';
import {
  ApiBearerAuth,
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
import { SanctionsSummaryDto } from './dto/strike.dto.js';
import { StrikesService } from '../../application/strikes.service.js';

@ApiTags('Guide / Sanctions')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ProblemDetailsDto })
@ApiForbiddenResponse({ type: ProblemDetailsDto })
@Roles(UserRole.GUIDE)
@Controller('guides/me/sanctions')
export class GuideSanctionsController {
  constructor(private readonly strikes: StrikesService) {}

  @Get()
  @ApiOperation({
    summary: 'Ver mis strikes, si estoy oculto y las multas por descontar',
  })
  @ApiOkResponse({ type: SanctionsSummaryDto })
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  async get(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<SanctionsSummaryDto> {
    return SanctionsSummaryDto.fromSummary(
      await this.strikes.summaryForGuide(user.id),
    );
  }
}
