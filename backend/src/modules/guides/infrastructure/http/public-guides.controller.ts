import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ProblemDetailsDto } from '../../../../common/dto/problem-details.dto.js';
import { Public } from '../../../auth/infrastructure/http/decorators/public.decorator.js';
import { AvailableGuidesQueryDto } from './dto/available-guides-query.dto.js';
import { PublicGuideDto } from './dto/public-guide.dto.js';
import { PublicGuidesService } from '../../application/public-guides.service.js';

@ApiTags('Guides')
@Public()
@Controller()
export class PublicGuidesController {
  constructor(private readonly publicGuides: PublicGuidesService) {}

  @Get('routes/:slug/guides')
  @ApiOperation({
    summary:
      'Guías autorizados para una ruta, opcionalmente libres en una fecha',
  })
  @ApiOkResponse({ type: [PublicGuideDto] })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  async listForRoute(
    @Param('slug') slug: string,
    @Query() query: AvailableGuidesQueryDto,
  ): Promise<PublicGuideDto[]> {
    const guides = await this.publicGuides.listForRoute(slug, query);
    return guides.map((guide) => PublicGuideDto.fromDomain(guide));
  }

  @Get('guides/:id')
  @ApiOperation({ summary: 'Perfil público de un guía aprobado' })
  @ApiOkResponse({ type: PublicGuideDto })
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  async getOne(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<PublicGuideDto> {
    return PublicGuideDto.fromDomain(await this.publicGuides.getById(id));
  }
}
