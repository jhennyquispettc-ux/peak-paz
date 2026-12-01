import { AppDataSource } from '../data-source.js';
import { seedDemoPhotos, seedDemoRoutes } from './demo-routes.seed.js';

await AppDataSource.initialize();
try {
  const created = await seedDemoRoutes(AppDataSource);
  console.log(`Rutas de demostración: ${created} creadas`);
  const photos = await seedDemoPhotos(AppDataSource);
  console.log(`Rutas existentes con fotos agregadas: ${photos}`);
} finally {
  await AppDataSource.destroy();
}
