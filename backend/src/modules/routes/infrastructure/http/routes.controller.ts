import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ProblemDetailsDto } from '../../../../common/dto/problem-details.dto.js';
import { Public } from '../../../auth/infrastructure/http/decorators/public.decorator.js';
import { RoutesService } from '../../application/routes.service.js';
import { ItineraryQueryDto } from './dto/itinerary-query.dto.js';
import { ItineraryDto } from './dto/itinerary.dto.js';
import { RouteDetailDto } from './dto/route-detail.dto.js';
import { RoutePageDto } from './dto/route-page.dto.js';
import { RouteQueryDto, toRouteFilters } from './dto/route-query.dto.js';
import { WeatherForecastDto } from './dto/weather.dto.js';

@ApiTags('Routes')
@Public()
@Controller('routes')
export class RoutesController {
  constructor(private readonly routesService: RoutesService) {}

  @Get()
  @ApiOperation({ summary: 'Catálogo público de rutas publicadas' })
  @ApiOkResponse({ type: RoutePageDto })
  async list(@Query() query: RouteQueryDto): Promise<RoutePageDto> {
    const page = await this.routesService.listPublished(toRouteFilters(query));
    return RoutePageDto.fromDomain(page, query.page, query.limit);
  }

  @Get(':slug')
  @ApiOperation({ summary: 'Ficha completa de una ruta publicada' })
  @ApiOkResponse({ type: RouteDetailDto })
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  async getOne(@Param('slug') slug: string): Promise<RouteDetailDto> {
    return RouteDetailDto.fromDomain(
      await this.routesService.getPublishedBySlug(slug),
    );
  }

  @Get(':slug/itinerary')
  @ApiOperation({ summary: 'Itinerario con horas según la hora de inicio' })
  @ApiOkResponse({ type: ItineraryDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  itinerary(
    @Param('slug') slug: string,
    @Query() query: ItineraryQueryDto,
  ): Promise<ItineraryDto> {
    return this.routesService.buildItinerary(slug, query.startTime);
  }

  @Get(':slug/weather')
  @ApiOperation({ summary: 'Pronóstico de 7 días en el punto de inicio' })
  @ApiOkResponse({ type: WeatherForecastDto })
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  @ApiServiceUnavailableResponse({ type: ProblemDetailsDto })
  weather(@Param('slug') slug: string): Promise<WeatherForecastDto> {
    return this.routesService.getWeather(slug);
  }
}
