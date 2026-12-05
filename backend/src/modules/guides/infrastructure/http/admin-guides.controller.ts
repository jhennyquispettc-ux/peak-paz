import { ApiFileResponse } from '../../../../common/swagger/api-file-response.decorator.js';
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  StreamableFile,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { PaginationMetaDto } from '../../../../common/dto/pagination-meta.dto.js';
import { ProblemDetailsDto } from '../../../../common/dto/problem-details.dto.js';
import { VerificationDecisionDto } from '../../../../common/dto/verification-decision.dto.js';
import { VerificationQueryDto } from '../../../../common/dto/verification-query.dto.js';
import { CurrentUser } from '../../../auth/infrastructure/http/decorators/current-user.decorator.js';
import { Roles } from '../../../auth/infrastructure/http/decorators/roles.decorator.js';
import type { AuthenticatedUser } from '../../../auth/domain/authenticated-user.js';
import { UserRole } from '../../../users/domain/users.enums.js';
import { GuideProfileDto } from './dto/guide-profile.dto.js';
import {
  GuideRouteDecisionDto,
  GuideRouteRequestDto,
  GuideRouteRequestPageDto,
  GuideRouteRequestQueryDto,
} from './dto/guide-route-request.dto.js';
import { GuidePageDto, GuideSummaryDto } from './dto/guide-summary.dto.js';
import { GuideVerificationService } from '../../application/guide-verification.service.js';

@ApiTags('Admin / Guides')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ProblemDetailsDto })
@ApiForbiddenResponse({ type: ProblemDetailsDto })
@Roles(UserRole.ADMIN)
@Controller('admin')
export class AdminGuidesController {
  constructor(private readonly verification: GuideVerificationService) {}

  @Get('guides')
  @ApiOperation({ summary: 'Listar guías por estado de verificación' })
  @ApiOkResponse({ type: GuidePageDto })
  async list(@Query() query: VerificationQueryDto): Promise<GuidePageDto> {
    const { items, total } = await this.verification.list({
      skip: query.skip,
      take: query.limit,
      status: query.status,
      search: query.search,
    });
    return {
      data: items.map((profile) => GuideSummaryDto.fromDomain(profile)),
      meta: PaginationMetaDto.of(query.page, query.limit, total),
    };
  }

  @Get('guides/:id')
  @ApiOperation({ summary: 'Ver el perfil completo de un guía' })
  @ApiOkResponse({ type: GuideProfileDto })
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  async getOne(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<GuideProfileDto> {
    return GuideProfileDto.fromDomain(await this.verification.getById(id));
  }

  @Get('guides/:id/documents/:documentId/file')
  @ApiOperation({ summary: 'Ver un documento del guía' })
  @ApiFileResponse()
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  async downloadDocument(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('documentId', ParseUUIDPipe) documentId: string,
  ): Promise<StreamableFile> {
    const file = await this.verification.openDocument(id, documentId);
    return new StreamableFile(file.stream, { type: file.mimetype });
  }

  @Patch('guides/:id/verification')
  @ApiOperation({ summary: 'Aprobar o rechazar a un guía' })
  @ApiOkResponse({ type: GuideProfileDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  async decide(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: VerificationDecisionDto,
    @CurrentUser() admin: AuthenticatedUser,
  ): Promise<GuideProfileDto> {
    return GuideProfileDto.fromDomain(
      await this.verification.decide(id, dto, admin.id),
    );
  }

  @Get('guide-routes')
  @ApiOperation({ summary: 'Listar pedidos de autorización por ruta' })
  @ApiOkResponse({ type: GuideRouteRequestPageDto })
  async listRouteRequests(
    @Query() query: GuideRouteRequestQueryDto,
  ): Promise<GuideRouteRequestPageDto> {
    const { items, total } = await this.verification.listRouteRequests({
      status: query.status,
      skip: query.skip,
      take: query.limit,
    });
    return {
      data: items.map((request) => GuideRouteRequestDto.fromDomain(request)),
      meta: PaginationMetaDto.of(query.page, query.limit, total),
    };
  }

  @Patch('guide-routes/:id')
  @ApiOperation({ summary: 'Aprobar o rechazar a un guía para una ruta' })
  @ApiOkResponse({ type: GuideRouteRequestDto })
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  async decideRoute(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: GuideRouteDecisionDto,
    @CurrentUser() admin: AuthenticatedUser,
  ): Promise<GuideRouteRequestDto> {
    return GuideRouteRequestDto.fromDomain(
      await this.verification.decideRoute(id, dto.status, admin.id),
    );
  }
}
