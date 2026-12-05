import { DataSource, EntityManager } from 'typeorm';
import { GearRecommendation } from '../../modules/routes/infrastructure/persistence/gear-recommendation.entity.js';
import { PointOfInterest } from '../../modules/routes/infrastructure/persistence/point-of-interest.entity.js';
import { RoutePhoto } from '../../modules/routes/infrastructure/persistence/route-photo.entity.js';
import { Route } from '../../modules/routes/infrastructure/persistence/route.entity.js';
import { AutonomyLevel } from '../../modules/routes/domain/routes.enums.js';
import { GEAR, ROUTES, routeTrack, type DemoRoute } from './demo-route-data.js';

function photoRows(manager: EntityManager, routeId: string, demo: DemoRoute) {
  return (demo.photos ?? []).map((photo, index) =>
    manager
      .getRepository(RoutePhoto)
      .create({ ...photo, routeId, sortOrder: index }),
  );
}

export async function seedDemoPhotos(dataSource: DataSource): Promise<number> {
  let updated = 0;
  for (const demo of ROUTES) {
    if (!demo.photos?.length) continue;
    const route = await dataSource
      .getRepository(Route)
      .findOne({ where: { slug: demo.slug }, select: { id: true } });
    if (!route) continue;
    const photos = dataSource.getRepository(RoutePhoto);
    if (await photos.exists({ where: { routeId: route.id } })) continue;
    await photos.save(photoRows(dataSource.manager, route.id, demo));
    updated++;
  }
  return updated;
}

export async function seedDemoRoutes(dataSource: DataSource): Promise<number> {
  const routes = dataSource.getRepository(Route);
  let created = 0;

  for (const demo of ROUTES) {
    if (
      await routes.exists({ where: { slug: demo.slug }, withDeleted: true })
    ) {
      continue;
    }
    await dataSource.transaction(async (manager) => {
      const start = demo.stops[0];
      const route = await manager.getRepository(Route).save(
        manager.getRepository(Route).create({
          slug: demo.slug,
          nameEs: demo.nameEs,
          nameEn: demo.nameEn,
          descriptionEs: demo.descriptionEs,
          descriptionEn: demo.descriptionEn ?? demo.descriptionEs,
          difficulty: demo.difficulty,
          autonomyLevel: AutonomyLevel.GUIDE_RECOMMENDED,
          days: demo.days,
          distanceKm: demo.distanceKm,
          elevationGainM: demo.gain,
          elevationLossM: demo.loss,
          maxAltitudeM: demo.maxAlt,
          startTimeFrom: demo.window[0],
          startTimeTo: demo.window[1],
          howToGetThereEs: demo.howToGetThereEs,
          howToGetThereEn: demo.howToGetThereEn ?? demo.howToGetThereEs,
          bestSeasonEs: 'De mayo a septiembre, en la época seca.',
          bestSeasonEn: 'From May to September, in the dry season.',
          emergencyContacts: 'Policía 110 · Bomberos 119 · Ambulancia 165',
          startLatitude: start.lat,
          startLongitude: start.lng,
          track: {
            type: 'LineString',
            coordinates: routeTrack(demo),
          },
          privatePrice: demo.privatePrice,
          groupMinPrice: demo.groupMinPrice,
          groupMaxPeople: 12,
          isPublished: true,
        }),
      );

      await manager.getRepository(PointOfInterest).save(
        demo.stops.map((stop, index) =>
          manager.getRepository(PointOfInterest).create({
            routeId: route.id,
            type: stop.type,
            nameEs: stop.name,
            nameEn: stop.nameEn ?? stop.name,
            latitude: stop.lat,
            longitude: stop.lng,
            altitudeM: stop.alt,
            isItineraryStop: true,
            stageOrder: index + 1,
            dayNumber: stop.day,
            minutesFromPrevious: stop.minutes,
            isOvernight: stop.overnight ?? false,
          }),
        ),
      );

      await manager.getRepository(GearRecommendation).save(
        GEAR.map((gear) =>
          manager.getRepository(GearRecommendation).create({
            routeId: route.id,
            category: gear.category,
            descriptionEs: gear.es,
            descriptionEn: gear.en,
            isRequired: gear.required,
          }),
        ),
      );

      await manager
        .getRepository(RoutePhoto)
        .save(photoRows(manager, route.id, demo));
    });
    created++;
  }
  return created;
}
