import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import type { SpeciesRepository } from '../../application/ports/species.repository.js';
import type { Species, SpeciesDraft } from '../../domain/route.js';
import { toDomainSpecies } from './route.mapper.js';
import { Species as SpeciesOrm } from './species.entity.js';

@Injectable()
export class TypeOrmSpeciesRepository implements SpeciesRepository {
  constructor(
    @InjectRepository(SpeciesOrm)
    private readonly repository: Repository<SpeciesOrm>,
  ) {}

  async findAll(): Promise<Species[]> {
    const items = await this.repository.find({
      order: { kind: 'ASC', commonNameEs: 'ASC' },
    });
    return items.map(toDomainSpecies);
  }

  async findById(id: string): Promise<Species | null> {
    const found = await this.repository.findOne({ where: { id } });
    return found ? toDomainSpecies(found) : null;
  }

  async findByIds(ids: string[]): Promise<Species[]> {
    const items = await this.repository.findBy({ id: In(ids) });
    return items.map(toDomainSpecies);
  }

  async insert(data: SpeciesDraft): Promise<Species> {
    const saved = await this.repository.save(
      Object.assign(new SpeciesOrm(), data),
    );
    return toDomainSpecies(saved);
  }

  async save(species: Species): Promise<Species> {
    const saved = await this.repository.save(
      Object.assign(new SpeciesOrm(), species),
    );
    return toDomainSpecies(saved);
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.repository.delete({ id });
    return Boolean(result.affected);
  }
}
