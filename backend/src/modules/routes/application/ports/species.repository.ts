import type { Species, SpeciesDraft } from '../../domain/route.js';

export interface SpeciesRepository {
  findAll(): Promise<Species[]>;
  findById(id: string): Promise<Species | null>;
  findByIds(ids: string[]): Promise<Species[]>;
  insert(data: SpeciesDraft): Promise<Species>;
  save(species: Species): Promise<Species>;
  delete(id: string): Promise<boolean>;
}

export const SPECIES_REPOSITORY = Symbol('SPECIES_REPOSITORY');
