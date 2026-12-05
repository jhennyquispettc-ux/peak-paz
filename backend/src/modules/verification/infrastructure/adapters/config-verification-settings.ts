import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { VerificationSettings } from '../../application/ports/verification-settings.port.js';

@Injectable()
export class ConfigVerificationSettings implements VerificationSettings {
  constructor(private readonly config: ConfigService) {}

  get emailTokenMinutes(): number {
    return this.config.getOrThrow<number>('EMAIL_TOKEN_MINUTES');
  }

  get emailResendSeconds(): number {
    return this.config.getOrThrow<number>('EMAIL_RESEND_SECONDS');
  }

  get tokenSecret(): string {
    return this.config.getOrThrow<string>('JWT_SECRET');
  }

  get publicWebUrl(): string {
    return this.config.getOrThrow<string>('PUBLIC_WEB_URL');
  }

  get documentBaseUrl(): string {
    return this.config.getOrThrow<string>('DOCUMENT_BASE_URL');
  }
}
