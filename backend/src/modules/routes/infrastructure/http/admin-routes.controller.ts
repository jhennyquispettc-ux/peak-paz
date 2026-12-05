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
  Query,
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
import { Roles } from '../../../auth/infrastructure/http/decorators/roles.decorator.js';
import { UserRole } from '../../../users/domain/users.enums.js';
import { RoutesService } from '../../application/routes.service.js';
import { AdminRouteQueryDto } from './dto/admin-route-query.dto.js';
import { CreateRouteDto } from './dto/create-route.dto.js';
import { RouteDetailDto } from './dto/route-detail.dto.js';
import { RoutePageDto } from './dto/route-page.dto.js';
import { toRouteFilters } from './dto/route-query.dto.js';
import { TrackSummaryDto } from './dto/track-summary.dto.js';
import { UpdatePublicationDto } from './dto/update-publication.dto.js';
import { UpdateRouteDto } from './dto/update-route.dto.js';
import type { UploadedFileData } from '../../../../common/types/uploaded-file.js';

const MAX_GPX_BYTES = 5 * 1024 * 1024;

@ApiTags('Admin / Routes')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ProblemDetailsDto })
@ApiForbiddenResponse({ type: ProblemDetailsDto })
@Roles(UserRole.ADMIN)
@Controller('admin/routes')
export class AdminRoutesController {
  constructor(private readonly routesService: RoutesService) {}

  @Get()
  @ApiOperation({ summary: 'Listar todas las rutas, publicadas o no' })
  @ApiOkResponse({ type: RoutePageDto })
  async list(@Query() query: AdminRouteQueryDto): Promise<RoutePageDto> {
    const page = await this.routesService.listAll({
      ...toRouteFilters(query),
      isPublished: query.isPublished,
    });
    return RoutePageDto.fromDomain(page, query.page, query.limit);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Ver una ruta con todo su contenido' })
  @ApiOkResponse({ type: RouteDetailDto })
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  async getOne(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<RouteDetailDto> {
    return RouteDetailDto.fromDomain(await this.routesService.getById(id));
  }

  @Post()
  @ApiOperation({ summary: 'Crear una ruta como borrador' })
  @ApiCreatedResponse({ type: RouteDetailDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  @ApiConflictResponse({ type: ProblemDetailsDto })
  async create(@Body() dto: CreateRouteDto): Promise<RouteDetailDto> {
    return RouteDetailDto.fromDomain(await this.routesService.create(dto));
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Editar los datos de una ruta' })
  @ApiOkResponse({ type: RouteDetailDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRouteDto,
  ): Promise<RouteDetailDto> {
    return RouteDetailDto.fromDomain(await this.routesService.update(id, dto));
  }

  @Patch(':id/publication')
  @ApiOperation({ summary: 'Publicar u ocultar una ruta' })
  @ApiOkResponse({ type: RouteDetailDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  async setPublication(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePublicationDto,
  ): Promise<RouteDetailDto> {
    return RouteDetailDto.fromDomain(
      await this.routesService.setPublication(id, dto.isPublished),
    );
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Dar de baja una ruta (borrado lógico)' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.routesService.remove(id);
  }

  @Post(':id/track')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_GPX_BYTES } }),
  )
  @ApiOperation({
    summary:
      'Importar el trazado desde un GPX y recalcular distancia y desnivel',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiCreatedResponse({ type: TrackSummaryDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  importTrack(
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: UploadedFileData | undefined,
  ): Promise<TrackSummaryDto> {
    return this.routesService.importTrack(id, file);
  }
}
