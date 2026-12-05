import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, QueryFailedError, Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { InterviewRepository } from '../../application/ports/interview.repository.js';
import type { ReviewSubject } from '../../domain/document-review.js';
import type {
  NewInterview,
  ProviderInterview,
} from '../../domain/interview.js';
import { InterviewAlreadyScheduledError } from '../../domain/verification.errors.js';
import { ProviderInterview as ProviderInterviewOrm } from './provider-interview.entity.js';
import { toDomainInterview } from './verification.mapper.js';

const UNIQUE_VIOLATION = '23505';

@Injectable()
export class TypeOrmInterviewRepository implements InterviewRepository {
  constructor(
    @InjectRepository(ProviderInterviewOrm)
    private readonly interviews: Repository<ProviderInterviewOrm>,
  ) {}

  async history(
    subjectType: ReviewSubject,
    subjectId: string,
    tx?: TransactionContext,
  ): Promise<ProviderInterview[]> {
    const repository = tx
      ? (tx as EntityManager).getRepository(ProviderInterviewOrm)
      : this.interviews;
    const found = await repository.find({
      where: { subjectType, subjectId },
      order: { createdAt: 'DESC', id: 'DESC' },
    });
    return found.map(toDomainInterview);
  }

  async findForUpdate(
    id: string,
    tx: TransactionContext,
  ): Promise<ProviderInterview | null> {
    const found = await (tx as EntityManager)
      .getRepository(ProviderInterviewOrm)
      .findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
    return found ? toDomainInterview(found) : null;
  }

  async create(
    data: NewInterview,
    tx: TransactionContext,
  ): Promise<ProviderInterview> {
    const repository = (tx as EntityManager).getRepository(
      ProviderInterviewOrm,
    );
    try {
      const saved = await repository.save(repository.create(data));
      return toDomainInterview(saved);
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { code?: string }).code === UNIQUE_VIOLATION
      ) {
        throw new InterviewAlreadyScheduledError();
      }
      throw error;
    }
  }

  async save(
    interview: ProviderInterview,
    tx: TransactionContext,
  ): Promise<ProviderInterview> {
    const saved = await (tx as EntityManager)
      .getRepository(ProviderInterviewOrm)
      .save(Object.assign(new ProviderInterviewOrm(), interview));
    return toDomainInterview(saved);
  }
}
