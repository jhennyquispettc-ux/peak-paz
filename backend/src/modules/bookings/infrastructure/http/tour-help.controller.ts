import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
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
import { PaginationMetaDto } from '../../../../common/dto/pagination-meta.dto.js';
import { ProblemDetailsDto } from '../../../../common/dto/problem-details.dto.js';
import { CurrentUser } from '../../../auth/infrastructure/http/decorators/current-user.decorator.js';
import { Roles } from '../../../auth/infrastructure/http/decorators/roles.decorator.js';
import type { AuthenticatedUser } from '../../../auth/domain/authenticated-user.js';
import { UserRole } from '../../../users/domain/users.enums.js';
import {
  AdminTourHelpDto,
  AdminTourHelpPageDto,
  AttendTourHelpDto,
  CreateTourHelpDto,
  TourHelpDto,
  TourHelpQueryDto,
} from './dto/tour-help.dto.js';
import { TourHelpService } from '../../application/tour-help.service.js';

@ApiTags('Tour help')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ProblemDetailsDto })
@ApiForbiddenResponse({ type: ProblemDetailsDto })
@ApiNotFoundResponse({ type: ProblemDetailsDto })
@Controller()
export class TourHelpController {
  constructor(private readonly help: TourHelpService) {}

  @Post('bookings/:id/help')
  @Roles(UserRole.TOURIST)
  @ApiOperation({
    summary:
      'Pedir ayuda durante el tour. Avisa al administrador, sin mover dinero ni sancionar',
  })
  @ApiCreatedResponse({ type: TourHelpDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  @ApiConflictResponse({ type: ProblemDetailsDto })
  async ask(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateTourHelpDto,
  ): Promise<TourHelpDto> {
    return TourHelpDto.fromEntity(
      await this.help.ask(user.id, id, dto.description),
    );
  }

  @Get('bookings/:id/help')
  @Roles(UserRole.TOURIST)
  @ApiOperation({ summary: 'Ver mis pedidos de ayuda de un tour' })
  @ApiOkResponse({ type: [TourHelpDto] })
  async listMine(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<TourHelpDto[]> {
    const requests = await this.help.listForTourist(user.id, id);
    return requests.map((request) => TourHelpDto.fromEntity(request));
  }

  @Get('admin/help-requests')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Listar pedidos de ayuda con los contactos, los más antiguos primero',
  })
  @ApiOkResponse({ type: AdminTourHelpPageDto })
  async list(@Query() query: TourHelpQueryDto): Promise<AdminTourHelpPageDto> {
    const page = await this.help.list({
      skip: query.skip,
      take: query.limit,
      status: query.status,
    });
    return {
      data: page.items.map((request) => AdminTourHelpDto.fromHelp(request)),
      meta: PaginationMetaDto.of(query.page, query.limit, page.total),
    };
  }

  @Post('admin/help-requests/:id/attend')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Registrar cómo se atendió un pedido de ayuda y avisar al turista',
  })
  @ApiOkResponse({ type: AdminTourHelpDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  @ApiConflictResponse({ type: ProblemDetailsDto })
  async attend(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AttendTourHelpDto,
  ): Promise<AdminTourHelpDto> {
    return AdminTourHelpDto.fromHelp(
      await this.help.attend(user.id, id, dto.note),
    );
  }
}
