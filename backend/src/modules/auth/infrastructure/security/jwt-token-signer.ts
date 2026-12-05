import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AppConfig } from '../../../../config/app.config.js';
import type { TokenPayload } from '../../domain/authenticated-user.js';
import { InvalidTokenError } from '../../domain/auth.errors.js';
import type { TokenSigner } from '../../application/ports/token-signer.port.js';

@Injectable()
export class JwtTokenSigner implements TokenSigner {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: AppConfig,
  ) {}

  get expiresIn(): string {
    return this.config.jwt.expiresIn;
  }

  sign(payload: TokenPayload): Promise<string> {
    return this.jwt.signAsync(payload);
  }

  async verify(token: string): Promise<TokenPayload> {
    try {
      return await this.jwt.verifyAsync<TokenPayload>(token);
    } catch {
      throw new InvalidTokenError();
    }
  }
}
