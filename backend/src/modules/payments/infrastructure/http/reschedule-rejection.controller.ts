import {
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiBadGatewayResponse,
  ApiBearerAuth,
  ApiConflictResponse,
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
import { CancellationResultDto } from './dto/cancellation.dto.js';
import { RescheduleRejectionService } from '../../application/reschedule-rejection.service.js';

@ApiTags('Date changes')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ProblemDetailsDto })
@ApiForbiddenResponse({ type: ProblemDetailsDto })
@Roles(UserRole.TOURIST)
@Controller('bookings/:id/reschedules')
export class RescheduleRejectionController {
  constructor(private readonly rejections: RescheduleRejectionService) {}

  @Post(':rescheduleId/reject')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Rechazar la nueva fecha. La reserva se cancela con reembolso del 100% y el administrador revisa la cancelación del guía',
  })
  @ApiOkResponse({ type: CancellationResultDto })
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  @ApiConflictResponse({ type: ProblemDetailsDto })
  @ApiBadGatewayResponse({ type: ProblemDetailsDto })
  async reject(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('rescheduleId', ParseUUIDPipe) rescheduleId: string,
  ): Promise<CancellationResultDto> {
    const result = await this.rejections.reject(user.id, id, rescheduleId);
    return CancellationResultDto.fromResult(result, false);
  }
}
