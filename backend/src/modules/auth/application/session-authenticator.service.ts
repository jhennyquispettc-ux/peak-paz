import { Inject, Injectable } from '@nestjs/common';
import { UserAccountsService } from '../../users/application/user-accounts.service.js';
import type { AuthenticatedUser } from '../domain/authenticated-user.js';
import { InvalidTokenError } from '../domain/auth.errors.js';
import {
  assertAccountActive,
  assertEmailVerified,
  assertGuideMayWork,
  needsGuideAccess,
  type AccessOptions,
} from '../domain/session-access.js';
import {
  GUIDE_ACCESS_LOOKUP,
  type GuideAccessLookup,
} from './ports/guide-access.port.js';
import { TOKEN_SIGNER, type TokenSigner } from './ports/token-signer.port.js';

@Injectable()
export class SessionAuthenticator {
  constructor(
    private readonly users: UserAccountsService,
    @Inject(TOKEN_SIGNER) private readonly tokens: TokenSigner,
    @Inject(GUIDE_ACCESS_LOOKUP) private readonly guides: GuideAccessLookup,
  ) {}

  async authenticate(
    token: string,
    options: AccessOptions,
  ): Promise<AuthenticatedUser> {
    const payload = await this.tokens.verify(token);
    const user = await this.users.findById(payload.sub);
    if (!user) throw new InvalidTokenError();
    assertAccountActive(user);
    assertEmailVerified(user, options);
    if (needsGuideAccess(user, options)) {
      assertGuideMayWork(await this.guides.findByUserId(user.id), options);
    }
    return { id: user.id, email: user.email, role: user.role };
  }
}
