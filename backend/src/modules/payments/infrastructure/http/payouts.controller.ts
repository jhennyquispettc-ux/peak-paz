import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
} from '@nestjs/common';
import {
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
import { PayoutDto, PayoutPageDto, PayoutQueryDto } from './dto/payout.dto.js';
import { PayoutsService } from '../../application/payouts.service.js';

@ApiTags('Payouts')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ProblemDetailsDto })
@ApiForbiddenResponse({ type: ProblemDetailsDto })
@Controller()
export class PayoutsController {
  constructor(private readonly payouts: PayoutsService) {}

  @Get('guides/me/payouts')
  @Roles(UserRole.GUIDE)
  @ApiOperation({ summary: 'Liquidaciones del guía' })
  @ApiOkResponse({ type: PayoutPageDto })
  async listMine(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: PayoutQueryDto,
  ): Promise<PayoutPageDto> {
    const page = await this.payouts.listForGuide(user.id, {
      skip: query.skip,
      take: query.limit,
      status: query.status,
    });
    return PayoutPageDto.fromPage(page, query);
  }

  @Get('agencies/me/payouts')
  @Roles(UserRole.AGENCY)
  @ApiOperation({ summary: 'Liquidaciones de la agencia' })
  @ApiOkResponse({ type: PayoutPageDto })
  async listAgency(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: PayoutQueryDto,
  ): Promise<PayoutPageDto> {
    const page = await this.payouts.listForAgency(user.id, {
      skip: query.skip,
      take: query.limit,
      status: query.status,
    });
    return PayoutPageDto.fromPage(page, query);
  }

  @Get('admin/payouts')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Liquidaciones pendientes y pagadas' })
  @ApiOkResponse({ type: PayoutPageDto })
  async listAll(@Query() query: PayoutQueryDto): Promise<PayoutPageDto> {
    const page = await this.payouts.listAll({
      skip: query.skip,
      take: query.limit,
      status: query.status,
    });
    return PayoutPageDto.fromPage(page, query);
  }

  @Patch('admin/payouts/:id/paid')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Marcar una liquidación como pagada por transferencia',
  })
  @ApiOkResponse({ type: PayoutDto })
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  @ApiConflictResponse({ type: ProblemDetailsDto })
  async markPaid(@Param('id', ParseUUIDPipe) id: string): Promise<PayoutDto> {
    return PayoutDto.fromRow(await this.payouts.markPaid(id));
  }
}
