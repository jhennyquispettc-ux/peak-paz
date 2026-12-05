import { ApiFileResponse } from '../../../../common/swagger/api-file-response.decorator.js';
import { SensitiveRateLimit } from '../../../../common/security/rate-limits.js';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ProblemDetailsDto } from '../../../../common/dto/problem-details.dto.js';
import { VerificationDocumentDto } from '../../../../common/dto/verification-document.dto.js';
import type { UploadedFileData } from '../../../../common/types/uploaded-file.js';
import { documentUploadSchema } from '../../../../common/swagger/document-upload-schema.js';
import { MAX_DOCUMENT_BYTES } from '../../../verification/domain/verification-documents.js';
import { CurrentUser } from '../../../auth/infrastructure/http/decorators/current-user.decorator.js';
import { Roles } from '../../../auth/infrastructure/http/decorators/roles.decorator.js';
import type { AuthenticatedUser } from '../../../auth/domain/authenticated-user.js';
import { UserRole } from '../../../users/domain/users.enums.js';
import { AgencyDocumentType } from '../../domain/agencies.enums.js';
import { AgencyDto } from './dto/agency.dto.js';
import { UpdateAgencyDto } from './dto/update-agency.dto.js';
import { UploadAgencyDocumentDto } from './dto/upload-agency-document.dto.js';
import { AgencyProfilesService } from '../../application/agency-profiles.service.js';

@ApiTags('Agencies / Own profile')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ProblemDetailsDto })
@ApiForbiddenResponse({ type: ProblemDetailsDto })
@Roles(UserRole.AGENCY)
@Controller('agencies/me')
export class AgencyProfileController {
  constructor(private readonly profiles: AgencyProfilesService) {}

  @Get()
  @ApiOperation({ summary: 'Datos y documentos de la agencia' })
  @ApiOkResponse({ type: AgencyDto })
  async getMine(@CurrentUser() user: AuthenticatedUser): Promise<AgencyDto> {
    return AgencyDto.fromDomain(await this.profiles.getMine(user.id));
  }

  @Patch()
  @ApiOperation({ summary: 'Editar los datos de la agencia' })
  @ApiOkResponse({ type: AgencyDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  async updateMine(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateAgencyDto,
  ): Promise<AgencyDto> {
    return AgencyDto.fromDomain(await this.profiles.updateMine(user.id, dto));
  }

  @SensitiveRateLimit()
  @Post('documents')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_DOCUMENT_BYTES } }),
  )
  @ApiOperation({
    summary: 'Subir un documento. Reemplaza al anterior del mismo tipo',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: documentUploadSchema(Object.values(AgencyDocumentType)) })
  @ApiCreatedResponse({ type: VerificationDocumentDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  async uploadDocument(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UploadAgencyDocumentDto,
    @UploadedFile() file: UploadedFileData | undefined,
  ): Promise<VerificationDocumentDto> {
    return VerificationDocumentDto.fromEntity(
      await this.profiles.uploadDocument(user.id, dto, file),
    );
  }

  @Get('documents/:documentId/file')
  @ApiOperation({ summary: 'Descargar un documento propio' })
  @ApiFileResponse()
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  async downloadDocument(
    @CurrentUser() user: AuthenticatedUser,
    @Param('documentId', ParseUUIDPipe) documentId: string,
  ): Promise<StreamableFile> {
    const file = await this.profiles.openDocument(user.id, documentId);
    return new StreamableFile(file.stream, { type: file.mimetype });
  }

  @Delete('documents/:documentId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Eliminar un documento propio' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  removeDocument(
    @CurrentUser() user: AuthenticatedUser,
    @Param('documentId', ParseUUIDPipe) documentId: string,
  ): Promise<void> {
    return this.profiles.removeDocument(user.id, documentId);
  }

  @Post('verification-request')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Pedir una nueva revisión después de un rechazo' })
  @ApiOkResponse({ type: AgencyDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  async requestReview(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AgencyDto> {
    return AgencyDto.fromDomain(await this.profiles.requestReview(user.id));
  }
}
