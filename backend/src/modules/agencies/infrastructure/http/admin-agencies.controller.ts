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
import {
  AgencyDto,
  AgencyPageDto,
  AgencySummaryDto,
} from './dto/agency.dto.js';
import { AgencyVerificationService } from '../../application/agency-verification.service.js';

@ApiTags('Admin / Agencies')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ProblemDetailsDto })
@ApiForbiddenResponse({ type: ProblemDetailsDto })
@Roles(UserRole.ADMIN)
@Controller('admin/agencies')
export class AdminAgenciesController {
  constructor(private readonly verification: AgencyVerificationService) {}

  @Get()
  @ApiOperation({ summary: 'Listar agencias por estado de verificación' })
  @ApiOkResponse({ type: AgencyPageDto })
  async list(@Query() query: VerificationQueryDto): Promise<AgencyPageDto> {
    const { items, total } = await this.verification.list({
      skip: query.skip,
      take: query.limit,
      status: query.status,
      search: query.search,
    });
    return {
      data: items.map((agency) => AgencySummaryDto.fromDomain(agency)),
      meta: PaginationMetaDto.of(query.page, query.limit, total),
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Ver los datos completos de una agencia' })
  @ApiOkResponse({ type: AgencyDto })
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  async getOne(@Param('id', ParseUUIDPipe) id: string): Promise<AgencyDto> {
    return AgencyDto.fromDomain(await this.verification.getById(id));
  }

  @Get(':id/documents/:documentId/file')
  @ApiOperation({ summary: 'Ver un documento de la agencia' })
  @ApiFileResponse()
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  async downloadDocument(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('documentId', ParseUUIDPipe) documentId: string,
  ): Promise<StreamableFile> {
    const file = await this.verification.openDocument(id, documentId);
    return new StreamableFile(file.stream, { type: file.mimetype });
  }

  @Patch(':id/verification')
  @ApiOperation({ summary: 'Aprobar o rechazar a una agencia' })
  @ApiOkResponse({ type: AgencyDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  async decide(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: VerificationDecisionDto,
    @CurrentUser() admin: AuthenticatedUser,
  ): Promise<AgencyDto> {
    return AgencyDto.fromDomain(
      await this.verification.decide(id, dto, admin.id),
    );
  }
}
