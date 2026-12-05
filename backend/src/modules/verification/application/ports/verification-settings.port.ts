export interface VerificationSettings {
  readonly emailTokenMinutes: number;
  readonly emailResendSeconds: number;
  readonly tokenSecret: string;
  readonly publicWebUrl: string;
  readonly documentBaseUrl: string;
}

export const VERIFICATION_SETTINGS = Symbol('VERIFICATION_SETTINGS');
