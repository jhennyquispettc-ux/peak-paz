import { ApiFileResponse } from '../../../../common/swagger/api-file-response.decorator.js';
import { SensitiveRateLimit } from '../../../../common/security/rate-limits.js';
import { AllowUnverifiedEmail } from '../../../auth/infrastructure/http/decorators/allow-unverified-email.decorator.js';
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
  ApiConflictResponse,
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
import { GuideDocumentType } from '../../domain/guides.enums.js';
import { GuideProfileDto } from './dto/guide-profile.dto.js';
import { GuideRouteDto } from './dto/guide-route.dto.js';
import { RequestGuideRouteDto } from './dto/request-guide-route.dto.js';
import { UpdateGuideProfileDto } from './dto/update-guide-profile.dto.js';
import { UploadGuideDocumentDto } from './dto/upload-guide-document.dto.js';
import { GuideProfilesService } from '../../application/guide-profiles.service.js';

@ApiTags('Guides / Own profile')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ProblemDetailsDto })
@ApiForbiddenResponse({ type: ProblemDetailsDto })
@Roles(UserRole.GUIDE)
@AllowUnverifiedEmail()
@Controller('guides/me')
export class GuideProfileController {
  constructor(private readonly profiles: GuideProfilesService) {}

  @Get()
  @ApiOperation({ summary: 'Perfil, documentos y rutas del guía' })
  @ApiOkResponse({ type: GuideProfileDto })
  async getMine(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<GuideProfileDto> {
    return GuideProfileDto.fromDomain(await this.profiles.getMine(user.id));
  }

  @Patch()
  @ApiOperation({ summary: 'Editar el perfil del guía' })
  @ApiOkResponse({ type: GuideProfileDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  async updateMine(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateGuideProfileDto,
  ): Promise<GuideProfileDto> {
    return GuideProfileDto.fromDomain(
      await this.profiles.updateMine(user.id, dto),
    );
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
  @ApiBody({ schema: documentUploadSchema(Object.values(GuideDocumentType)) })
  @ApiCreatedResponse({ type: VerificationDocumentDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  async uploadDocument(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UploadGuideDocumentDto,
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
  @ApiOkResponse({ type: GuideProfileDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  async requestReview(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<GuideProfileDto> {
    return GuideProfileDto.fromDomain(
      await this.profiles.requestReview(user.id),
    );
  }

  @Post('routes')
  @ApiOperation({ summary: 'Pedir autorización para guiar una ruta' })
  @ApiCreatedResponse({ type: GuideRouteDto })
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  @ApiConflictResponse({ type: ProblemDetailsDto })
  async requestRoute(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RequestGuideRouteDto,
  ): Promise<GuideRouteDto> {
    return GuideRouteDto.fromDomain(
      await this.profiles.requestRoute(user.id, dto.routeId),
    );
  }

  @Delete('routes/:routeId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Retirar una ruta de las que ofrece el guía' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  withdrawRoute(
    @CurrentUser() user: AuthenticatedUser,
    @Param('routeId', ParseUUIDPipe) routeId: string,
  ): Promise<void> {
    return this.profiles.withdrawRoute(user.id, routeId);
  }
}
