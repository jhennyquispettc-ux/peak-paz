import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppConfig } from '../../config/app.config.js';
import { GEAR_RECOMMENDATION_REPOSITORY } from './application/ports/gear-recommendation.repository.js';
import { POINT_OF_INTEREST_REPOSITORY } from './application/ports/point-of-interest.repository.js';
import { ROUTE_PHOTO_REPOSITORY } from './application/ports/route-photo.repository.js';
import { ROUTE_REPOSITORY } from './application/ports/route.repository.js';
import { SPECIES_REPOSITORY } from './application/ports/species.repository.js';
import { TRACK_PARSER } from './application/ports/track-parser.port.js';
import {
  FALLBACK_WEATHER_PROVIDER,
  PRIMARY_WEATHER_PROVIDER,
  WEATHER_CACHE_OPTIONS,
} from './application/ports/weather-provider.port.js';
import { PublicRouteCache } from './application/public-route-cache.js';
import { RouteCatalogService } from './application/route-catalog.service.js';
import { RouteContentService } from './application/route-content.service.js';
import { RoutesService } from './application/routes.service.js';
import { SpeciesService } from './application/species.service.js';
import { TourIntervalService } from './application/tour-interval.service.js';
import { WeatherService } from './application/weather.service.js';
import { FastXmlGpxParser } from './infrastructure/gpx/fast-xml-gpx.parser.js';
import { AdminRouteContentController } from './infrastructure/http/admin-route-content.controller.js';
import { AdminRoutesController } from './infrastructure/http/admin-routes.controller.js';
import { AdminSpeciesController } from './infrastructure/http/admin-species.controller.js';
import { RoutesController } from './infrastructure/http/routes.controller.js';
import { GearRecommendation } from './infrastructure/persistence/gear-recommendation.entity.js';
import { PointOfInterest } from './infrastructure/persistence/point-of-interest.entity.js';
import { RoutePhoto } from './infrastructure/persistence/route-photo.entity.js';
import { Route } from './infrastructure/persistence/route.entity.js';
import { Species } from './infrastructure/persistence/species.entity.js';
import { TypeOrmGearRecommendationRepository } from './infrastructure/persistence/typeorm-gear-recommendation.repository.js';
import { TypeOrmPointOfInterestRepository } from './infrastructure/persistence/typeorm-point-of-interest.repository.js';
import { TypeOrmRoutePhotoRepository } from './infrastructure/persistence/typeorm-route-photo.repository.js';
import { TypeOrmRouteRepository } from './infrastructure/persistence/typeorm-route.repository.js';
import { TypeOrmSpeciesRepository } from './infrastructure/persistence/typeorm-species.repository.js';
import { MetNorwayProvider } from './infrastructure/weather/met-norway.provider.js';
import { OpenMeteoProvider } from './infrastructure/weather/open-meteo.provider.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Route,
      PointOfInterest,
      GearRecommendation,
      RoutePhoto,
      Species,
    ]),
  ],
  controllers: [
    RoutesController,
    AdminRoutesController,
    AdminRouteContentController,
    AdminSpeciesController,
  ],
  providers: [
    { provide: ROUTE_REPOSITORY, useClass: TypeOrmRouteRepository },
    {
      provide: POINT_OF_INTEREST_REPOSITORY,
      useClass: TypeOrmPointOfInterestRepository,
    },
    {
      provide: GEAR_RECOMMENDATION_REPOSITORY,
      useClass: TypeOrmGearRecommendationRepository,
    },
    { provide: ROUTE_PHOTO_REPOSITORY, useClass: TypeOrmRoutePhotoRepository },
    { provide: SPECIES_REPOSITORY, useClass: TypeOrmSpeciesRepository },
    { provide: TRACK_PARSER, useClass: FastXmlGpxParser },
    OpenMeteoProvider,
    MetNorwayProvider,
    { provide: PRIMARY_WEATHER_PROVIDER, useExisting: OpenMeteoProvider },
    { provide: FALLBACK_WEATHER_PROVIDER, useExisting: MetNorwayProvider },
    {
      provide: WEATHER_CACHE_OPTIONS,
      useFactory: (config: AppConfig) => ({
        cacheMinutes: config.weather.cacheMinutes,
      }),
      inject: [AppConfig],
    },
    PublicRouteCache,
    RoutesService,
    RouteContentService,
    SpeciesService,
    WeatherService,
    TourIntervalService,
    RouteCatalogService,
  ],
  exports: [RouteCatalogService],
})
export class RoutesModule {}
