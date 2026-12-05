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
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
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
import { SpeciesService } from '../../application/species.service.js';
import { CreateSpeciesDto } from './dto/create-species.dto.js';
import { SpeciesDto } from './dto/species.dto.js';
import { UpdateSpeciesDto } from './dto/update-species.dto.js';

@ApiTags('Admin / Species')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ProblemDetailsDto })
@ApiForbiddenResponse({ type: ProblemDetailsDto })
@Roles(UserRole.ADMIN)
@Controller('admin/species')
export class AdminSpeciesController {
  constructor(private readonly speciesService: SpeciesService) {}

  @Get()
  @ApiOperation({ summary: 'Catálogo de flora y fauna' })
  @ApiOkResponse({ type: [SpeciesDto] })
  async list(): Promise<SpeciesDto[]> {
    const items = await this.speciesService.list();
    return items.map((item) => SpeciesDto.fromDomain(item));
  }

  @Post()
  @ApiOperation({ summary: 'Agregar una especie' })
  @ApiCreatedResponse({ type: SpeciesDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  async create(@Body() dto: CreateSpeciesDto): Promise<SpeciesDto> {
    return SpeciesDto.fromDomain(await this.speciesService.create(dto));
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Editar una especie' })
  @ApiOkResponse({ type: SpeciesDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSpeciesDto,
  ): Promise<SpeciesDto> {
    return SpeciesDto.fromDomain(await this.speciesService.update(id, dto));
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Eliminar una especie y sus vínculos con rutas' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.speciesService.remove(id);
  }
}
