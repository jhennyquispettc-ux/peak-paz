import { Inject, Injectable } from '@nestjs/common';
import type { Species, SpeciesDraft, SpeciesPatch } from '../domain/route.js';
import { SpeciesNotFoundError } from '../domain/routes.errors.js';
import { PublicRouteCache } from './public-route-cache.js';
import {
  SPECIES_REPOSITORY,
  type SpeciesRepository,
} from './ports/species.repository.js';

@Injectable()
export class SpeciesService {
  constructor(
    @Inject(SPECIES_REPOSITORY) private readonly species: SpeciesRepository,
    private readonly cache: PublicRouteCache,
  ) {}

  list(): Promise<Species[]> {
    return this.species.findAll();
  }

  create(draft: SpeciesDraft): Promise<Species> {
    return this.species.insert(draft);
  }

  async update(id: string, patch: SpeciesPatch): Promise<Species> {
    const species = await this.species.findById(id);
    if (!species) throw new SpeciesNotFoundError();
    Object.assign(species, patch);
    const saved = await this.species.save(species);
    this.cache.invalidate();
    return saved;
  }

  async remove(id: string): Promise<void> {
    if (!(await this.species.delete(id))) throw new SpeciesNotFoundError();
    this.cache.invalidate();
  }
}
