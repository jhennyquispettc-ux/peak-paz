import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { RoutePhotoRepository } from '../../application/ports/route-photo.repository.js';
import type { NewRoutePhoto, RoutePhoto } from '../../domain/route.js';
import { RoutePhoto as RoutePhotoOrm } from './route-photo.entity.js';
import { toDomainPhoto } from './route.mapper.js';

@Injectable()
export class TypeOrmRoutePhotoRepository implements RoutePhotoRepository {
  constructor(
    @InjectRepository(RoutePhotoOrm)
    private readonly repository: Repository<RoutePhotoOrm>,
  ) {}

  async insert(data: NewRoutePhoto): Promise<RoutePhoto> {
    const saved = await this.repository.save(
      Object.assign(new RoutePhotoOrm(), data),
    );
    return toDomainPhoto(saved);
  }

  async deleteInRoute(routeId: string, photoId: string): Promise<boolean> {
    const result = await this.repository.delete({ id: photoId, routeId });
    return Boolean(result.affected);
  }
}
