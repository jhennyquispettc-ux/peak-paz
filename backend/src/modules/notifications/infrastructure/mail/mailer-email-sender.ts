import { Injectable } from '@nestjs/common';
import { html, Mailer } from '@nestjs/mail';
import { AppConfig } from '../../../../config/app.config.js';
import type {
  EmailSender,
  OutgoingEmail,
} from '../../application/ports/email-sender.port.js';

@Injectable()
export class MailerEmailSender implements EmailSender {
  constructor(
    private readonly mailer: Mailer,
    private readonly config: AppConfig,
  ) {}

  async send(email: OutgoingEmail): Promise<void> {
    const link = email.link
      ? new URL(email.link, this.config.mail.publicWebUrl).toString()
      : null;
    const firstName = email.to.name;
    await this.mailer.send({
      to: email.to,
      subject: email.subject,
      html: link
        ? html`<p>Hola, ${firstName}.</p>
            <p>${email.body}</p>
            <p><a href="${link}">Ver en Peak Paz</a></p>`
        : html`<p>Hola, ${firstName}.</p>
            <p>${email.body}</p>`,
      idempotencyKey: email.idempotencyKey,
      signal: email.signal,
      retry: false,
    });
  }
}
