import { Inject, Injectable } from '@nestjs/common';
import {
  CLOCK,
  type Clock,
} from '../../../common/application/ports/clock.port.js';
import {
  NOTIFICATIONS,
  type NotificationKind,
  type Notifications,
} from '../../../common/application/ports/notifications.port.js';
import {
  UNIT_OF_WORK,
  type TransactionContext,
  type UnitOfWork,
} from '../../../common/application/unit-of-work.js';
import type { GuideCredentialType } from '../../guides/domain/guides.enums.js';
import type { ReviewSubject } from '../domain/document-review.js';
import {
  assertCanApprove,
  evaluateApproval,
  isMeetingLink,
  toInterviewView,
  type ApprovalState,
  type InterviewModality,
  type InterviewResult,
  type InterviewSubject,
  type InterviewView,
  type ProviderInterview,
} from '../domain/interview.js';
import {
  CredentialTypeRequiredError,
  InterviewAlreadyClosedError,
  InterviewDateInPastError,
  InvalidMeetingLinkError,
  NotFoundError,
  PremisesNotVisitedError,
} from '../domain/verification.errors.js';
import {
  DOCUMENT_REVIEW_REPOSITORY,
  type DocumentReviewRepository,
} from './ports/document-review.repository.js';
import {
  INTERVIEW_REPOSITORY,
  type InterviewRepository,
} from './ports/interview.repository.js';
import {
  PROVIDER_SUBJECTS,
  type ProviderSubjects,
} from './ports/provider-subjects.port.js';

export interface ScheduleInterviewInput {
  scheduledAt: string;
  modality: InterviewModality;
  location: string;
}

export interface RecordInterviewInput {
  result: InterviewResult;
  notes: string;
  premisesVisited?: boolean;
  credentialType?: GuideCredentialType;
}

@Injectable()
export class InterviewService {
  constructor(
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(INTERVIEW_REPOSITORY) private readonly records: InterviewRepository,
    @Inject(DOCUMENT_REVIEW_REPOSITORY)
    private readonly documentReviews: DocumentReviewRepository,
    @Inject(PROVIDER_SUBJECTS) private readonly subjects: ProviderSubjects,
    @Inject(NOTIFICATIONS) private readonly notifications: Notifications,
  ) {}

  async overview(subject: ReviewSubject, id: string) {
    const owner = await this.subjectOrFail(subject, id);
    const history = await this.records.history(subject, id);
    return {
      interviews: history.map((item) => toInterviewView(item)),
      approval: await this.approval(owner, history),
      credentialType: owner.credentialType,
    };
  }

  async mine(userId: string): Promise<{ interviews: InterviewView[] }> {
    const owner = await this.subjects.findInterviewSubjectByUser(userId);
    if (!owner) throw new NotFoundError();
    const history = await this.records.history(owner.subject, owner.id);
    return {
      interviews: history
        .filter((item) => item.status === 'SCHEDULED')
        .map((item) => ({ ...toInterviewView(item), notes: null })),
    };
  }

  async schedule(
    subject: ReviewSubject,
    id: string,
    input: ScheduleInterviewInput,
    adminId: string,
  ): Promise<InterviewView> {
    const owner = await this.subjectOrFail(subject, id);
    const scheduledAt = new Date(input.scheduledAt);
    if (scheduledAt <= this.clock.now()) throw new InterviewDateInPastError();
    const location = input.location.trim();
    if (input.modality === 'VIRTUAL' && !isMeetingLink(location)) {
      throw new InvalidMeetingLinkError();
    }
    const saved = await this.unitOfWork.run(async (tx) => {
      const created = await this.records.create(
        {
          subjectType: subject,
          subjectId: id,
          scheduledAt,
          modality: input.modality,
          location,
          scheduledById: adminId,
        },
        tx,
      );
      await this.notify(tx, owner, 'INTERVIEW_SCHEDULED', created);
      return created;
    });
    return toInterviewView(saved);
  }

  async record(
    id: string,
    input: RecordInterviewInput,
    adminId: string,
  ): Promise<InterviewView> {
    const saved = await this.unitOfWork.run(async (tx) => {
      const interview = await this.openInterview(id, tx);
      const owner = await this.subjectOrFail(
        interview.subjectType,
        interview.subjectId,
        tx,
      );
      if (input.result === 'PASSED') {
        if (owner.subject === 'AGENCY' && input.premisesVisited !== true) {
          throw new PremisesNotVisitedError();
        }
        if (owner.subject === 'GUIDE') {
          const credentialType = input.credentialType ?? owner.credentialType;
          if (!credentialType) throw new CredentialTypeRequiredError();
          await this.subjects.setGuideCredentialType(
            owner.id,
            credentialType,
            tx,
          );
        }
      }
      interview.status = input.result;
      interview.notes = input.notes.trim();
      interview.premisesVisited =
        owner.subject === 'AGENCY' ? (input.premisesVisited ?? false) : null;
      interview.recordedById = adminId;
      interview.recordedAt = this.clock.now();
      return this.records.save(interview, tx);
    });
    return toInterviewView(saved);
  }

  async cancel(id: string, adminId: string): Promise<InterviewView> {
    const saved = await this.unitOfWork.run(async (tx) => {
      const interview = await this.openInterview(id, tx);
      const owner = await this.subjectOrFail(
        interview.subjectType,
        interview.subjectId,
        tx,
      );
      interview.status = 'CANCELLED';
      interview.recordedById = adminId;
      interview.recordedAt = this.clock.now();
      const updated = await this.records.save(interview, tx);
      await this.notify(tx, owner, 'INTERVIEW_CANCELLED', updated);
      return updated;
    });
    return toInterviewView(saved);
  }

  async assertCanApprove(
    subject: ReviewSubject,
    id: string,
    tx?: TransactionContext,
  ): Promise<void> {
    const owner = await this.subjectOrFail(subject, id, tx);
    const state = await this.approval(
      owner,
      await this.records.history(subject, id, tx),
      tx,
    );
    assertCanApprove(state);
  }

  private async approval(
    owner: InterviewSubject,
    history: ProviderInterview[],
    tx?: TransactionContext,
  ): Promise<ApprovalState> {
    const review = await this.documentReviews.latest(
      owner.subject,
      owner.id,
      tx,
    );
    return evaluateApproval(owner, history, review);
  }

  private async subjectOrFail(
    subject: ReviewSubject,
    id: string,
    tx?: TransactionContext,
  ): Promise<InterviewSubject> {
    const owner = await this.subjects.findInterviewSubject(subject, id, tx);
    if (!owner) throw new NotFoundError();
    return owner;
  }

  private async openInterview(
    id: string,
    tx: TransactionContext,
  ): Promise<ProviderInterview> {
    const interview = await this.records.findForUpdate(id, tx);
    if (!interview) throw new NotFoundError();
    if (interview.status !== 'SCHEDULED')
      throw new InterviewAlreadyClosedError();
    return interview;
  }

  private notify(
    tx: TransactionContext,
    owner: InterviewSubject,
    kind: NotificationKind,
    interview: ProviderInterview,
  ): Promise<void> {
    const date = new Intl.DateTimeFormat('es-BO', {
      timeZone: 'America/La_Paz',
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(interview.scheduledAt);
    return this.notifications.notify(tx, owner.userId, kind, {
      date,
      modality: interview.modality,
      location: interview.location,
      path: owner.subject === 'GUIDE' ? '/mi-verificacion' : '/panel/perfil',
    });
  }
}
