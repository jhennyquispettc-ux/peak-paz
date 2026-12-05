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
import {
  DisputeDto,
  DisputePageDto,
  DisputeQueryDto,
} from '../../../bookings/infrastructure/http/dto/tour-check.dto.js';
import { UserRole } from '../../../users/domain/users.enums.js';
import {
  DisputeResolutionDto,
  ResolveDisputeDto,
} from './dto/dispute-resolution.dto.js';
import { DisputeResolutionService } from '../../application/dispute-resolution.service.js';

@ApiTags('Admin / Disputes')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ProblemDetailsDto })
@ApiForbiddenResponse({ type: ProblemDetailsDto })
@Roles(UserRole.ADMIN)
@Controller('admin/disputes')
export class AdminDisputesController {
  constructor(private readonly disputes: DisputeResolutionService) {}

  @Get()
  @ApiOperation({
    summary:
      'Listar disputas por no presentación del guía o inicio sin confirmar, las más antiguas primero',
  })
  @ApiOkResponse({ type: DisputePageDto })
  async list(@Query() query: DisputeQueryDto): Promise<DisputePageDto> {
    const page = await this.disputes.list({
      skip: query.skip,
      take: query.limit,
      status: query.status,
    });
    return {
      data: page.items.map((dispute) => DisputeDto.fromEntity(dispute)),
      meta: PaginationMetaDto.of(query.page, query.limit, page.total),
    };
  }

  @Get(':id')
  @ApiOperation({
    summary:
      'Ver una disputa con la reconfirmación, el inicio de cada parte y la distancia del guía al punto de partida',
  })
  @ApiOkResponse({ type: DisputeDto })
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  async get(@Param('id', ParseUUIDPipe) id: string): Promise<DisputeDto> {
    return DisputeDto.fromEntity(await this.disputes.get(id));
  }

  @Post(':id/resolve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Resolver la disputa: el tour se hizo y se paga al guía, o el guía no se presentó, se reembolsa al turista y el guía recibe un strike grave',
  })
  @ApiOkResponse({ type: DisputeResolutionDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  @ApiConflictResponse({ type: ProblemDetailsDto })
  async resolve(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResolveDisputeDto,
  ): Promise<DisputeResolutionDto> {
    return DisputeResolutionDto.fromResolution(
      await this.disputes.resolve(user.id, id, dto),
    );
  }
}
