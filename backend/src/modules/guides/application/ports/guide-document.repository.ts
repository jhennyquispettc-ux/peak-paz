import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { GuideDocumentType } from '../../domain/guides.enums.js';
import type {
  GuideDocument,
  NewGuideDocument,
} from '../../domain/guide-profile.js';

export interface GuideDocumentRepository {
  findOwned(id: string, guideProfileId: string): Promise<GuideDocument | null>;
  findByType(
    guideProfileId: string,
    type: GuideDocumentType,
    tx: TransactionContext,
  ): Promise<GuideDocument[]>;
  deleteByType(
    guideProfileId: string,
    type: GuideDocumentType,
    tx: TransactionContext,
  ): Promise<void>;
  deleteById(id: string, tx: TransactionContext): Promise<void>;
  insert(
    data: NewGuideDocument,
    tx: TransactionContext,
  ): Promise<GuideDocument>;
}

export const GUIDE_DOCUMENT_REPOSITORY = Symbol('GUIDE_DOCUMENT_REPOSITORY');
