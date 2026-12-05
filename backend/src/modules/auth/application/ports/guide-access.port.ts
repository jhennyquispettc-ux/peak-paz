import type { GuideAccess } from '../../domain/session-access.js';

export interface GuideAccessLookup {
  findByUserId(userId: string): Promise<GuideAccess | null>;
}

export const GUIDE_ACCESS_LOOKUP = Symbol('GUIDE_ACCESS_LOOKUP');
