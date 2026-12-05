export interface OutgoingEmail {
  to: { address: string; name: string };
  subject: string;
  body: string;
  link: string | null;
  idempotencyKey: string;
  signal: AbortSignal;
}

export interface EmailSender {
  send(email: OutgoingEmail): Promise<void>;
}

export const EMAIL_SENDER = Symbol('EMAIL_SENDER');
