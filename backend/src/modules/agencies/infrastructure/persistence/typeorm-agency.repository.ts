import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { Page } from '../../../../common/domain/page.js';
import type {
  AgencyPageFilters,
  AgencyRepository,
} from '../../application/ports/agency.repository.js';
import type { Agency, AgencyDetail, NewAgency } from '../../domain/agency.js';
import { Agency as AgencyOrm } from './agency.entity.js';
import {
  toDomainAgency,
  toDomainAgencyDetail,
  toOrmAgency,
} from './agency.mapper.js';

const AGENCY_RELATIONS = { user: true, documents: true };

@Injectable()
export class TypeOrmAgencyRepository implements AgencyRepository {
  constructor(
    @InjectRepository(AgencyOrm)
    private readonly repository: Repository<AgencyOrm>,
  ) {}

  private repo(tx?: TransactionContext): Repository<AgencyOrm> {
    return (
      (tx as EntityManager | undefined)?.getRepository(AgencyOrm) ??
      this.repository
    );
  }

  async findById(id: string): Promise<AgencyDetail | null> {
    const found = await this.repository.findOne({
      where: { id },
      relations: AGENCY_RELATIONS,
    });
    return found ? toDomainAgencyDetail(found) : null;
  }

  async findByUserId(userId: string): Promise<AgencyDetail | null> {
    const found = await this.repository.findOne({
      where: { userId },
      relations: AGENCY_RELATIONS,
    });
    return found ? toDomainAgencyDetail(found) : null;
  }

  async findPlainById(
    id: string,
    tx?: TransactionContext,
  ): Promise<Agency | null> {
    const found = await this.repo(tx).findOne({ where: { id } });
    return found ? toDomainAgency(found) : null;
  }

  async findPlainByUserId(userId: string): Promise<Agency | null> {
    const found = await this.repository.findOne({ where: { userId } });
    return found ? toDomainAgency(found) : null;
  }

  existsByTaxId(taxId: string): Promise<boolean> {
    return this.repository.exists({ where: { taxId } });
  }

  async updateRating(
    id: string,
    ratingAverage: number,
    reviewsCount: number,
    tx: TransactionContext,
  ): Promise<void> {
    await this.repo(tx).update({ id }, { ratingAverage, reviewsCount });
  }

  async hideUntil(
    id: string,
    until: Date,
    tx: TransactionContext,
  ): Promise<void> {
    await this.repo(tx).update({ id }, { hiddenUntil: until });
  }

  async insert(data: NewAgency, tx: TransactionContext): Promise<Agency> {
    const repository = this.repo(tx);
    const saved = await repository.save(repository.create(data));
    return toDomainAgency(saved);
  }

  async save(agency: Agency, tx?: TransactionContext): Promise<Agency> {
    const saved = await this.repo(tx).save(toOrmAgency(agency));
    return toDomainAgency(saved);
  }

  async findPage(filters: AgencyPageFilters): Promise<Page<AgencyDetail>> {
    const query = this.repository
      .createQueryBuilder('agency')
      .innerJoinAndSelect('agency.user', 'user')
      .leftJoinAndSelect('agency.documents', 'document')
      .orderBy('agency.createdAt', 'ASC')
      .skip(filters.skip)
      .take(filters.take);

    if (filters.status) {
      query.andWhere('agency.verificationStatus = :status', {
        status: filters.status,
      });
    }
    if (filters.search) {
      query.andWhere(
        '(agency.legalName ILIKE :search OR agency.taxId ILIKE :search OR user.email ILIKE :search)',
        { search: `%${filters.search}%` },
      );
    }

    const [items, total] = await query.getManyAndCount();
    return { items: items.map(toDomainAgencyDetail), total };
  }
}
