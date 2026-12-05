import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { GuideDocumentRepository } from '../../application/ports/guide-document.repository.js';
import type {
  GuideDocument,
  NewGuideDocument,
} from '../../domain/guide-profile.js';
import type { GuideDocumentType } from '../../domain/guides.enums.js';
import { GuideDocument as GuideDocumentOrm } from './guide-document.entity.js';
import { toDomainGuideDocument } from './guide.mapper.js';

@Injectable()
export class TypeOrmGuideDocumentRepository implements GuideDocumentRepository {
  constructor(
    @InjectRepository(GuideDocumentOrm)
    private readonly repository: Repository<GuideDocumentOrm>,
  ) {}

  private repo(tx: TransactionContext): Repository<GuideDocumentOrm> {
    return (tx as EntityManager).getRepository(GuideDocumentOrm);
  }

  async findOwned(
    id: string,
    guideProfileId: string,
  ): Promise<GuideDocument | null> {
    const found = await this.repository.findOne({
      where: { id, guideProfileId },
    });
    return found ? toDomainGuideDocument(found) : null;
  }

  async findByType(
    guideProfileId: string,
    type: GuideDocumentType,
    tx: TransactionContext,
  ): Promise<GuideDocument[]> {
    const found = await this.repo(tx).findBy({ guideProfileId, type });
    return found.map(toDomainGuideDocument);
  }

  async deleteByType(
    guideProfileId: string,
    type: GuideDocumentType,
    tx: TransactionContext,
  ): Promise<void> {
    await this.repo(tx).delete({ guideProfileId, type });
  }

  async deleteById(id: string, tx: TransactionContext): Promise<void> {
    await this.repo(tx).delete({ id });
  }

  async insert(
    data: NewGuideDocument,
    tx: TransactionContext,
  ): Promise<GuideDocument> {
    const repository = this.repo(tx);
    const saved = await repository.save(repository.create(data));
    return toDomainGuideDocument(saved);
  }
}
