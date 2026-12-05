import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBadGatewayResponse,
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ProblemDetailsDto } from '../../../../common/dto/problem-details.dto.js';
import type { UploadedFileData } from '../../../../common/types/uploaded-file.js';
import { MAX_DOCUMENT_BYTES } from '../../../verification/domain/verification-documents.js';
import { CurrentUser } from '../../../auth/infrastructure/http/decorators/current-user.decorator.js';
import { Roles } from '../../../auth/infrastructure/http/decorators/roles.decorator.js';
import type { AuthenticatedUser } from '../../../auth/domain/authenticated-user.js';
import { UserRole } from '../../../users/domain/users.enums.js';
import {
  CancellationPreviewDto,
  CancellationResultDto,
  GuideCancellationDto,
  TouristCancellationDto,
} from './dto/cancellation.dto.js';
import { BookingCancellationService } from '../../application/booking-cancellation.service.js';

@ApiTags('Bookings')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ProblemDetailsDto })
@ApiForbiddenResponse({ type: ProblemDetailsDto })
@ApiNotFoundResponse({ type: ProblemDetailsDto })
@ApiConflictResponse({ type: ProblemDetailsDto })
@ApiBadGatewayResponse({ type: ProblemDetailsDto })
@Controller()
export class BookingCancellationController {
  constructor(private readonly cancellations: BookingCancellationService) {}

  @Get('bookings/:id/cancellation-preview')
  @Roles(UserRole.TOURIST)
  @ApiOperation({
    summary: 'Ver cuánto se devolvería si el turista cancela ahora',
  })
  @ApiOkResponse({ type: CancellationPreviewDto })
  preview(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CancellationPreviewDto> {
    return this.cancellations.previewForTourist(user.id, id);
  }

  @Post('bookings/:id/cancel')
  @Roles(UserRole.TOURIST)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Cancelar una reserva. Con 7 días o más se devuelve el 100%, de 3 a 6 días el 50% y con menos de 3 días nada',
  })
  @ApiOkResponse({ type: CancellationResultDto })
  async cancelByTourist(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TouristCancellationDto,
  ): Promise<CancellationResultDto> {
    const result = await this.cancellations.cancelByTourist(
      user.id,
      id,
      dto.reason,
    );
    return CancellationResultDto.fromResult(result, false);
  }

  @Post('guides/me/bookings/:id/cancel')
  @Roles(UserRole.GUIDE)
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileInterceptor('evidence', { limits: { fileSize: MAX_DOCUMENT_BYTES } }),
  )
  @ApiOperation({
    summary:
      'Cancelar una reserva aceptada o pagada con su motivo y un justificante opcional. El turista recibe el 100% si ya pagó y el administrador revisa la cancelación',
  })
  @ApiConsumes('multipart/form-data', 'application/json')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['reason'],
      properties: {
        reason: { type: 'string', example: 'Tengo fiebre y no puedo subir' },
        weather: { type: 'boolean', default: false },
        evidence: {
          type: 'string',
          format: 'binary',
          description: 'Justificante opcional. PDF, JPG o PNG de hasta 5 MB',
        },
      },
    },
  })
  @ApiOkResponse({ type: CancellationResultDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  async cancelByGuide(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: GuideCancellationDto,
    @UploadedFile() evidence: UploadedFileData | undefined,
  ): Promise<CancellationResultDto> {
    const result = await this.cancellations.cancelByGuide(
      user.id,
      id,
      dto.reason,
      dto.weather ?? false,
      evidence,
    );
    return CancellationResultDto.fromResult(result, true);
  }
}
