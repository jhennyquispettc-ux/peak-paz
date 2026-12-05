import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { AgencyDocumentRepository } from '../../application/ports/agency-document.repository.js';
import type { AgencyDocument, NewAgencyDocument } from '../../domain/agency.js';
import { AgencyDocument as AgencyDocumentOrm } from './agency-document.entity.js';
import { toDomainAgencyDocument } from './agency.mapper.js';

@Injectable()
export class TypeOrmAgencyDocumentRepository implements AgencyDocumentRepository {
  constructor(
    @InjectRepository(AgencyDocumentOrm)
    private readonly repository: Repository<AgencyDocumentOrm>,
  ) {}

  async insert(data: NewAgencyDocument): Promise<AgencyDocument> {
    const saved = await this.repository.save(this.repository.create(data));
    return toDomainAgencyDocument(saved);
  }

  async delete(id: string): Promise<void> {
    await this.repository.delete({ id });
  }

  async findOwned(
    id: string,
    agencyId: string,
  ): Promise<AgencyDocument | null> {
    const found = await this.repository.findOne({ where: { id, agencyId } });
    return found ? toDomainAgencyDocument(found) : null;
  }
}
