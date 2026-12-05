import {
  GearRecommendationNotFoundError,
  RoutePhotoNotFoundError,
  RouteNotFoundError,
} from '../domain/routes.errors.js';
import { PublicRouteCache } from './public-route-cache.js';
import { RouteContentService } from './route-content.service.js';

function build(options: { routeExists?: boolean; found?: boolean } = {}) {
  const gear = {
    insert: vi.fn(async (data) => ({ id: 'gear-1', ...data })),
    findInRoute: vi.fn(async () =>
      options.found === false ? null : { id: 'gear-1', nameEs: 'Gorro' },
    ),
    save: vi.fn(async (value) => value),
    deleteInRoute: vi.fn(async () => options.found !== false),
  };
  const photos = {
    insert: vi.fn(async (data) => ({ id: 'photo-1', ...data })),
    deleteInRoute: vi.fn(async () => options.found !== false),
  };
  const routes = {
    findById: vi.fn(async () =>
      options.routeExists === false ? null : { id: 'route-1' },
    ),
  };
  const cache = new PublicRouteCache({ now: () => new Date() });
  const invalidate = vi.spyOn(cache, 'invalidate');
  const service = new RouteContentService(
    routes as never,
    {} as never,
    gear as never,
    photos as never,
    {} as never,
    cache,
  );
  return { service, gear, photos, invalidate };
}

describe('RouteContentService, equipo y fotos', () => {
  it('actualiza el equipo recomendado y vacía la caché', async () => {
    const { service, gear, invalidate } = build();
    const saved = await service.updateGear('route-1', 'gear-1', {
      nameEs: 'Guantes',
    } as never);
    expect(saved).toMatchObject({ nameEs: 'Guantes' });
    expect(gear.save).toHaveBeenCalled();
    expect(invalidate).toHaveBeenCalledTimes(1);
  });

  it('falla al actualizar o quitar un equipo inexistente sin vaciar la caché', async () => {
    const { service, invalidate } = build({ found: false });
    await expect(
      service.updateGear('route-1', 'x', {} as never),
    ).rejects.toBeInstanceOf(GearRecommendationNotFoundError);
    await expect(service.removeGear('route-1', 'x')).rejects.toBeInstanceOf(
      GearRecommendationNotFoundError,
    );
    expect(invalidate).not.toHaveBeenCalled();
  });

  it('quita un equipo existente', async () => {
    const { service, invalidate } = build();
    await service.removeGear('route-1', 'gear-1');
    expect(invalidate).toHaveBeenCalledTimes(1);
  });

  it('agrega una foto a una ruta existente', async () => {
    const { service, photos, invalidate } = build();
    await service.addPhoto('route-1', { url: 'u' } as never);
    expect(photos.insert).toHaveBeenCalledWith({
      url: 'u',
      routeId: 'route-1',
    });
    expect(invalidate).toHaveBeenCalledTimes(1);
  });

  it('rechaza una foto para una ruta inexistente', async () => {
    const { service, photos } = build({ routeExists: false });
    await expect(
      service.addPhoto('route-1', { url: 'u' } as never),
    ).rejects.toBeInstanceOf(RouteNotFoundError);
    expect(photos.insert).not.toHaveBeenCalled();
  });

  it('quita una foto y falla si no existe', async () => {
    const found = build();
    await found.service.removePhoto('route-1', 'photo-1');
    expect(found.invalidate).toHaveBeenCalledTimes(1);
    const missing = build({ found: false });
    await expect(
      missing.service.removePhoto('route-1', 'x'),
    ).rejects.toBeInstanceOf(RoutePhotoNotFoundError);
  });
});
