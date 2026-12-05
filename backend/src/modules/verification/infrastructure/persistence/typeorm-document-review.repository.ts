import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { DocumentReviewRepository } from '../../application/ports/document-review.repository.js';
import type {
  DocumentFinding,
  DocumentRecommendation,
  DocumentReview,
  RequestedDocument,
  ReviewSubject,
} from '../../domain/document-review.js';
import { DocumentReview as DocumentReviewOrm } from './document-review.entity.js';
import { toDomainDocumentReview } from './verification.mapper.js';

@Injectable()
export class TypeOrmDocumentReviewRepository implements DocumentReviewRepository {
  constructor(
    @InjectRepository(DocumentReviewOrm)
    private readonly reviews: Repository<DocumentReviewOrm>,
  ) {}

  async findById(id: string): Promise<DocumentReview | null> {
    const found = await this.reviews.findOneBy({ id });
    return found ? toDomainDocumentReview(found) : null;
  }

  async latest(
    subjectType: ReviewSubject,
    subjectId: string,
    tx?: TransactionContext,
  ): Promise<DocumentReview | null> {
    const repository = tx
      ? (tx as EntityManager).getRepository(DocumentReviewOrm)
      : this.reviews;
    const found = await repository.findOne({
      where: { subjectType, subjectId },
      order: { createdAt: 'DESC', id: 'DESC' },
    });
    return found ? toDomainDocumentReview(found) : null;
  }

  async create(
    subjectType: ReviewSubject,
    subjectId: string,
    requested: RequestedDocument[],
    tx: TransactionContext,
  ): Promise<DocumentReview> {
    const repository = (tx as EntityManager).getRepository(DocumentReviewOrm);
    const saved = await repository.save(
      repository.create({ subjectType, subjectId, requested }),
    );
    return toDomainDocumentReview(saved);
  }

  async complete(
    id: string,
    recommendation: DocumentRecommendation,
    findings: DocumentFinding[],
  ): Promise<void> {
    await this.reviews
      .createQueryBuilder()
      .update()
      .set({
        status: 'COMPLETED',
        recommendation,
        findings: () => ':findings::jsonb',
        completedAt: new Date(),
      })
      .setParameter('findings', JSON.stringify(findings))
      .where('id = :id AND status = :status', { id, status: 'PENDING' })
      .execute();
  }

  async fail(id: string): Promise<void> {
    await this.reviews.update(
      { id, status: 'PENDING' },
      {
        status: 'FAILED',
        recommendation: 'MANUAL_REVIEW',
        completedAt: new Date(),
      },
    );
  }
}
