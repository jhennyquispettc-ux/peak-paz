import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { SessionAuthenticator } from '../../application/session-authenticator.service.js';
import type { AuthenticatedUser } from '../../domain/authenticated-user.js';
import { InvalidTokenError } from '../../domain/auth.errors.js';
import { ALLOW_UNVERIFIED_EMAIL } from './decorators/allow-unverified-email.decorator.js';
import { IS_PUBLIC_KEY } from './decorators/public.decorator.js';
import { REQUIRES_CURRENT_DOCUMENTS } from './decorators/requires-current-documents.decorator.js';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authenticator: SessionAuthenticator,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.flag(IS_PUBLIC_KEY, context);
    if (isPublic) return true;

    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: AuthenticatedUser }>();
    const token = this.extractToken(request);
    if (!token) throw new InvalidTokenError();

    request.user = await this.authenticator.authenticate(token, {
      allowUnverifiedEmail: this.flag(ALLOW_UNVERIFIED_EMAIL, context),
      requiresCurrentDocuments: this.flag(REQUIRES_CURRENT_DOCUMENTS, context),
    });
    return true;
  }

  private flag(key: string, context: ExecutionContext): boolean {
    return Boolean(
      this.reflector.getAllAndOverride<boolean>(key, [
        context.getHandler(),
        context.getClass(),
      ]),
    );
  }

  private extractToken(request: Request): string | null {
    const [scheme, token] = request.headers.authorization?.split(' ') ?? [];
    return scheme === 'Bearer' && token ? token : null;
  }
}
