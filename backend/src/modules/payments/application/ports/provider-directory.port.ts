export interface ProviderDirectory {
  findGuideProfileIdByUserId(userId: string): Promise<string | null>;
  findAgencyIdByUserId(userId: string): Promise<string | null>;
}

export const PROVIDER_DIRECTORY = Symbol('PROVIDER_DIRECTORY');

export interface PaymentTerms {
  readonly version: string;
}

export const PAYMENT_TERMS = Symbol('PAYMENT_TERMS');
