import type { TokenPayload } from '../../domain/authenticated-user.js';

export interface TokenSigner {
  readonly expiresIn: string;
  sign(payload: TokenPayload): Promise<string>;
  verify(token: string): Promise<TokenPayload>;
}

export const TOKEN_SIGNER = Symbol('TOKEN_SIGNER');
